import * as moteur from "./moteur.js";
import { CATEGORIES, MES_MOTS, nomCategorie } from "./mots.js";
import { charger, enregistrer, PARTIES_GARDEES, reglagesDe, relire, soireeVide, toutEffacer } from "./memoire.js";
import { coder, coderSauvegarde, lirePaires, lireSauvegarde, nettoyer } from "./partage.js";
import { codeQR, largeur, rangee, tenir } from "./dessins.js";

export const VERSION = "1.10.0";
const SOURCES = "https://github.com/Oceryon/Mytho";
const APK = `${SOURCES}/releases/latest/download/Mytho.apk`;
const ADRESSE = "oceryon.github.io/Mytho";
/** L'application Android sert les mêmes fichiers depuis cette adresse réservée, sans réseau. */
const DANS_ANDROID = location.hostname === "appassets.androidplatform.net";
/** Annoncées une fois à l'accueil, à qui jouait déjà. */
const NOUVEAUTES = { version: "1.9.0", textes: [
  ["Les paires trop faciles", "« Toutes les paires » montre celles où l'imposteur est tombé dès le premier vote."],
  ["Une meilleure idée ?", "En écartant une paire, propose la tienne : elle entre en jeu aussitôt."],
  ["Le carnet", "Dans le palmarès, retrouve les mots, les menteurs et les gagnants de chaque partie."],
  ["Des tables avec leurs réglages", "Une table gardée retient aussi le mode, les rôles et les catégories de mots."],
] };

const etat = charger();
const racine = document.getElementById("jeu");
let ecran = { nom: "accueil" };
let versionPrete = false; // une version plus récente attend le retour à l'accueil
let menage = []; // à défaire en quittant l'écran : minuteur, écouteurs

/* ---------- Outils d'affichage ---------- */

/** Crée un élément. Les textes passent par textContent : un prénom ne peut rien injecter. */
function h(balise, props = {}, ...enfants) {
  const el = document.createElement(balise);
  for (const [cle, val] of Object.entries(props)) {
    if (cle.startsWith("on")) el.addEventListener(cle.slice(2), val);
    else if (cle in el && typeof val === "boolean") el[cle] = val;
    else if (cle === "value") el.value = val;
    else if (val !== undefined && val !== null && val !== false) el.setAttribute(cle, val);
  }
  el.append(...enfants.flat().filter((e) => e !== null && e !== undefined && e !== false).map(insecable));
  return el;
}

/** Espaces insécables du français : un « ? » ou un guillemet ne part jamais seul à la ligne. */
const insecable = (e) => (typeof e === "string" ? e.replace(/ ([?!:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0") : e);

/** Le titre rétrécit si son plus long mot dépasse la largeur : petit téléphone, gros caractères. */
const titre = (texte, classe) => h("h1", { tabindex: "-1", class: ["titre", classe].filter(Boolean).join(" "), style: `--largeur:${largeur(texte)}` }, texte);
const bouton = (texte, action, props = {}) =>
  h("button", { type: "button", onclick: action, ...props }, texte);
const principal = (texte, action, props = {}) => bouton(texte, action, { class: "principal", ...props });
const discret = (texte, action, props = {}) => bouton(texte, action, { class: "discret", ...props });
const pluriel = (n, un, plusieurs = un + "s") => `${n} ${n > 1 ? plusieurs : un}`;

/** « de Paul », « d'Alice » */
const de = (nom) => (/^[aeiouyhàâéèêëîïôöùûü]/i.test(nom) ? "d'" : "de ") + nom;

/** Un grand mot remplit la largeur sans jamais être coupé : on mesure son plus long morceau. */
const grandMot = (texte, classe) => h("span", { class: classe, style: `--largeur:${largeur(texte)}` }, texte);

const ECRANS = {
  accueil, preparation, distribution, discussion, oubli, depart, vote, urne, depouillement, revelation, fin,
  regles, decouvrir, palmares, soiree, carnet, fiche, mesMots, paires, ecartes, sauvegarde, nouveautes, juge, recevoir, installer, partager, reglages,
};
const EN_JEU = ["distribution", "discussion", "depart", "vote", "juge", "urne", "depouillement", "revelation", "fin"];
/** Couleur du fond : bleu quand un secret circule ou que les citoyens l'emportent, rose pour l'imposteur. */
function ton() {
  const p = etat.partie;
  if (["accueil", "distribution"].includes(ecran.nom) || (ecran.nom === "decouvrir" && !ecran.etape) || (ecran.nom === "oubli" && ecran.joueur !== undefined)) return "bleu";
  if (ecran.nom === "fin") return p.gagnants === "citoyens" ? "bleu" : "rose";
  if (suspense()) return "clair";
  if (ecran.nom === "revelation") return { citoyen: "bleu", imposteur: "rose", blanc: "clair" }[figure(p.joueurs[p.dernierElimine].role, p.mode)];
  return "clair";
}

function dessiner({ nouveau }) {
  menage.forEach((f) => f());
  menage = [];
  const actif = document.activeElement?.id;
  const contenu = ECRANS[ecran.nom](ecran);
  racine.className = [ecran.nom, nouveau && "entree"].filter(Boolean).join(" ");
  racine.replaceChildren(...contenu.filter(Boolean));
  if (nouveau) {
    scrollTo(0, 0);
    racine.querySelector("h1")?.focus({ preventScroll: true });
  } else if (actif) {
    document.getElementById(actif)?.focus({ preventScroll: true });
  }
}

const sombre = matchMedia("(prefers-color-scheme: dark)");
const enSombre = () => etat.apparence === "sombre" || (etat.apparence === "auto" && sombre.matches);
function poserFond() {
  const t = ton();
  document.documentElement.toggleAttribute("data-nuit", enSombre());
  document.documentElement.dataset.ton = t;
  document.querySelector('meta[name="theme-color"]').content =
    { bleu: "#1d43dc", rose: "#d81b72", clair: enSombre() ? "#0b1238" : "#f3f6fe" }[t];
  // Couleur des icônes du système, en haut puis en bas : l'accueil finit sur un mur blanc
  const fonce = t !== "clair" || enSombre();
  window.MythoAndroid?.fond(fonce, fonce && ecran.nom !== "accueil");
}
sombre.addEventListener("change", poserFond);

function aller(nom, details = {}) {
  if (nom === "accueil" && versionPrete) return location.reload();
  ecran = { nom, ...details };
  if (EN_JEU.includes(nom)) etat.ecran = ecran;
  enregistrer(etat);
  poserFond();
  dessiner({ nouveau: true });
  garderAllume(EN_JEU.includes(nom) || nom === "oubli");
  if (nom !== "accueil" && !history.state?.jeu) history.pushState({ jeu: true }, "");
}

/** Redessine l'écran courant après un réglage, sans perdre la position ni le champ actif. */
function rafraichir() {
  enregistrer(etat);
  dessiner({ nouveau: false });
}

/** Bouton « retour » du téléphone. Répond faux quand il n'y a plus qu'à sortir. */
function retour() {
  if (ecran.nom === "accueil") return false;
  aller(["vote", "juge", "urne", "depouillement", "oubli", "depart"].includes(ecran.nom) && etat.partie ? "discussion" : ecran.de ?? "accueil", ecran.puis ? { de: ecran.puis } : {});
  return true;
}
window.mythoRetour = retour;
addEventListener("popstate", () => retour());

/* ---------- Téléphone : écran allumé, vibration, son ---------- */

let verrou = null;
async function garderAllume(oui) {
  try {
    if (oui && !verrou) {
      verrou = await navigator.wakeLock?.request("screen");
      verrou?.addEventListener("release", () => { verrou = null; });
    } else if (!oui && verrou) await verrou.release();
  } catch { verrou = null; }
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && EN_JEU.includes(ecran.nom)) garderAllume(true);
});

const vibrer = (motif) => { if (etat.vibrations) try { navigator.vibrate?.(motif); } catch { /* absent sur iPhone */ } };

let audio = null;
function preparerSon() {
  try { audio ??= new AudioContext(); audio.resume(); } catch { audio = null; }
}
function note(frequence, depart, duree, volume = 0.2, onde = "sine", arrivee = frequence) {
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + depart;
  o.type = onde;
  o.frequency.setValueAtTime(frequence, t);
  o.frequency.exponentialRampToValueAtTime(arrivee, t + duree);
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + duree);
  o.connect(g).connect(audio.destination);
  o.start(t);
  o.stop(t + duree + 0.02);
}
/** Tout est calculé sur place : aucun fichier de son à garder. */
const SONS = {
  minuteur: () => [660, 660, 440].forEach((f, i) => note(f, i * 0.25, 0.22, 0.25)),
  suspense: () => [0, 0.5, 0.92, 1.24].forEach((t, i) => note(110, t, 0.2, 0.35 + i * 0.05, "triangle", 48)),
  citoyen: () => [392, 330].forEach((f, i) => note(f, i * 0.2, 0.4, 0.16, "triangle")),
  adversaire: () => [523, 659, 784].forEach((f, i) => note(f, i * 0.09, 0.35, 0.16, "triangle")),
  victoire: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.13, i === 3 ? 0.8 : 0.3, 0.16, "triangle")),
};
function jouer(son) {
  if (audio && etat.son) SONS[son]();
}

/* ---------- Vocabulaire ---------- */

/** Dans « Mot secret », celui qui n'a pas de mot est l'imposteur. */
function nomRole(role, mode) {
  if (role === "citoyen") return "Citoyen";
  return role === "blanc" && mode === "proches" ? "M.\u00a0Blanc" : "Imposteur";
}

const barre = (gauche, droite) => h("nav", { class: "barre" }, gauche, droite);
const quitter = () => discret("Quitter", () => aller("accueil"));

/** L'idole qui représente un rôle. */
const figure = (role, mode) => (role === "blanc" && mode === "secret" ? "imposteur" : role);

/* ---------- Accueil ---------- */

let invitation = null; // proposition d'installation de Chrome
addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  invitation = e;
  if (ecran.nom === "installer") rafraichir();
});

const installe = () => DANS_ANDROID || matchMedia("(display-mode: standalone)").matches || Boolean(navigator.standalone);

/** Personne n'a encore joué sur ce téléphone. */
const nouveauVenu = () => !etat.guide && !etat.joueurs.length && !etat.palmares.joueurs.length;
const partiesFinies = () => etat.palmares.citoyens + etat.palmares.imposteurs + etat.palmares.blanc;

function accueil() {
  const enCours = etat.partie && !etat.partie.gagnants;
  return [
    h("header", {},
      h("h1", { tabindex: "-1", class: "enseigne", "aria-label": "Mytho" },
        h("span", { "aria-hidden": "true" }, "MYTH", h("span", { class: "copie" }, "O"))),
      h("p", { class: "accroche" }, "Un téléphone, un mot, un menteur.")),
    rangee(["citoyen", "citoyen", "citoyen", "imposteur", "citoyen"]),
    h("div", { class: "mur" },
      maj.version ? miseAJour(true) : aDuNouveau() && h("div", { class: "maj" }, h("p", {}, "Mytho a changé"),
        bouton("Quoi de neuf ?", () => aller("nouveautes"), { class: "second" })),
      enCours && principal("Reprendre la partie", () => aller(etat.ecran.nom, etat.ecran)),
      bouton("Nouvelle partie", () => aller("preparation"), { class: enCours ? "second" : "principal" }),
      nouveauVenu() && bouton("Première fois ? Fais un essai", () => aller("decouvrir"), { class: "second" }),
      h("div", { class: "deux" },
        discret("Réglages", () => aller("reglages")),
        discret("Règles", () => aller("regles")),
        discret("Partager", () => aller("partager"))),
      h("div", { class: "deux" },
        partiesFinies() > 0 && discret("Palmarès", () => aller("palmares")),
        !installe() && discret("Installer", () => aller("installer")))),
  ];
}

const aDuNouveau = () => etat.nouveautes !== NOUVEAUTES.version && !nouveauVenu();

function nouveautes() {
  etat.nouveautes = NOUVEAUTES.version;
  enregistrer(etat);
  return [
    barre(discret("Retour", retour)),
    titre("Quoi de neuf ?"),
    ...NOUVEAUTES.textes.map(([nom, texte]) => h("section", {}, h("h2", {}, nom), h("p", {}, texte))),
  ];
}

/* ---------- Préparation ---------- */

let messageJoueur = "";
let retrait = null; // la table d'avant, pour pouvoir revenir en arrière
const garderAvant = (texte) => { retrait = { texte, joueurs: [...etat.joueurs], partie: etat.partie, ecran: etat.ecran }; };

/** Les points marqués depuis la dernière remise à zéro, même par quelqu'un qui s'est absenté. */
const pointsDuSoir = (nom) => etat.soiree.joueurs.find((j) => moteur.memeNom(j.nom, nom))?.points ?? 0;
const aDesPoints = () => [...etat.joueurs, ...etat.soiree.joueurs].some((j) => j.points);
const partiesDuSoir = () => etat.soiree.citoyens + etat.soiree.imposteurs + etat.soiree.blanc;
const jour = (date) => new Date(date).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });

function nouvelleSoiree() {
  etat.soiree = soireeVide();
  etat.joueurs.forEach((j) => { j.points = 0; });
}

/** La même personne sous un autre prénom : ses points du soir la suivent. */
function renommerCeSoir(ancien, nouveau) {
  if (etat.soiree.joueurs.some((j) => moteur.memeNom(j.nom, ancien))) etat.soiree = moteur.renommer(etat.soiree, ancien, nouveau);
  const assis = etat.joueurs.find((j) => moteur.memeNom(j.nom, nouveau));
  if (assis) assis.points = pointsDuSoir(nouveau);
}

const renommerAuCarnet = (ancien, nouveau) => etat.carnet.forEach((p) => {
  const changer = (nom) => (nom && moteur.memeNom(nom, ancien) ? nouveau : nom);
  p.seul = changer(p.seul);
  p.menteurs = p.menteurs.map(changer);
});

function oublierJoueur(j) {
  etat.palmares.joueurs = etat.palmares.joueurs.filter((k) => k !== j);
  renommerAuCarnet(j.nom, "Quelqu'un");
  if (!etat.joueurs.some((k) => moteur.memeNom(k.nom, j.nom)))
    etat.soiree.joueurs = etat.soiree.joueurs.filter((k) => !moteur.memeNom(k.nom, j.nom));
}

const composition = () => {
  const n = Math.max(etat.joueurs.length, moteur.JOUEURS_MIN);
  const voulue = etat.auto ? moteur.compositionConseillee(n, etat.mode) : etat;
  return moteur.ajusterComposition(voulue, n, etat.mode);
};

function ajouterJoueur(nom) {
  nom = nom.trim().replace(/\s+/g, " ");
  if (!nom) return;
  retrait = null;
  if (etat.joueurs.some((j) => j.nom.toLowerCase() === nom.toLowerCase()))
    messageJoueur = `Il y a déjà ${nom} dans la partie.`;
  else {
    etat.joueurs.push({ nom, points: pointsDuSoir(nom) });
    messageJoueur = "";
    changementDeTable();
  }
  rafraichir();
}

/** La partie en cours ne correspond plus à ceux qui sont assis : on l'abandonne. */
function changementDeTable() {
  etat.partie = null;
  etat.ecran = null;
}

function ligneJoueur(joueur, i) {
  const renommer = (e) => {
    const nom = e.target.value.trim().replace(/\s+/g, " ");
    const pris = etat.joueurs.some((j, k) => k !== i && j.nom.toLowerCase() === nom.toLowerCase());
    if (!nom || pris) e.target.value = joueur.nom;
    else if (nom !== joueur.nom) {
      const ancien = joueur.nom;
      joueur.nom = nom;
      renommerCeSoir(ancien, nom);
      const enJeu = etat.partie?.joueurs.find((j) => moteur.memeNom(j.nom, ancien));
      if (enJeu) enJeu.nom = nom; // c'est la même personne : la partie continue
      enregistrer(etat);
    }
  };
  return h("li", {},
    h("input", {
      id: `joueur-${i}`, value: joueur.nom, maxlength: "16", "aria-label": `Joueur ${i + 1}`,
      autocomplete: "off", enterkeyhint: "done", onchange: renommer,
      onkeydown: (e) => e.key === "Enter" && e.target.blur(),
    }),
    joueur.points > 0 && h("span", { class: "points" }, pluriel(joueur.points, "point")),
    i > 0 && bouton("↑", () => {
      etat.joueurs.splice(i - 1, 0, ...etat.joueurs.splice(i, 1));
      retrait = null;
      changementDeTable();
      rafraichir();
    }, { class: "rond", "aria-label": `Monter ${joueur.nom} d'une place` }),
    bouton("×", () => {
      garderAvant(`${joueur.nom} quitte la table.`);
      messageJoueur = "";
      etat.joueurs.splice(i, 1);
      changementDeTable();
      rafraichir();
      document.getElementById("annuler").focus({ preventScroll: true });
    }, { class: "rond", "aria-label": `Retirer ${joueur.nom}` }));
}

function compteur(cle, nom, aide) {
  const c = composition();
  const n = Math.max(etat.joueurs.length, moteur.JOUEURS_MIN);
  const changer = (pas) => {
    Object.assign(etat, c, { [cle]: c[cle] + pas, auto: false });
    rafraichir();
  };
  const permis = (pas) => {
    const voulue = { ...c, [cle]: c[cle] + pas };
    const obtenue = moteur.ajusterComposition(voulue, n, etat.mode);
    return obtenue.imposteurs === voulue.imposteurs && obtenue.blancs === voulue.blancs;
  };
  return h("div", { class: "compteur" },
    h("div", {}, h("strong", {}, nom), h("small", {}, aide)),
    h("div", { class: "pas" }, bouton("−", () => changer(-1), { class: "rond", id: `${cle}-moins`, disabled: !permis(-1), "aria-label": `Moins : ${nom}` }),
    h("output", { "aria-label": nom }, String(c[cle])),
    bouton("+", () => changer(1), { class: "rond", id: `${cle}-plus`, disabled: !permis(1), "aria-label": `Plus : ${nom}` })));
}

/** Choix unique sous forme de boutons radio habillés. */
function choix(nom, titre, valeurs, courante, choisir, classe) {
  return h("div", { class: classe, role: "radiogroup", "aria-label": titre },
    valeurs.map(([valeur, texte, aide]) =>
      h("label", {},
        h("input", {
          type: "radio", name: nom, id: `${nom}-${valeur}`, checked: valeur === courante,
          onchange: () => { choisir(valeur); rafraichir(); },
        }),
        h("span", {}, h("strong", {}, texte), aide && h("small", {}, aide)))));
}

/** Réglage replié : son titre dit déjà ce qui est choisi, on ne l'ouvre que pour changer. */
const deplies = new Set();
const repliable = (id, titre, resume, ...contenu) =>
  h("details", {
    open: deplies.has(id),
    ontoggle: (e) => (e.target.open ? deplies.add(id) : deplies.delete(id)),
  }, h("summary", { id: `titre-${id}` }, h("strong", {}, titre), h("span", {}, resume)),
  h("div", { class: "dedans" }, ...contenu));

/** Les paires des catégories cochées, sans celles que les joueurs ont écartées. */
const pairesChoisies = () => [
  ...CATEGORIES.filter((c) => etat.categories.includes(c.id))
    .flatMap((c) => c.paires.map((mots) => ({ mots, categorie: c.id }))),
  ...(etat.categories.includes(MES_MOTS) ? etat.mesMots.map((mots) => ({ mots, categorie: MES_MOTS })) : []),
].filter((c) => !etat.ecartees.includes(moteur.clePaire(c.mots)));

const paireEnCours = () => moteur.clePaire([etat.partie.motCitoyen, etat.partie.motImposteur]);

function categories() {
  const ids = [...CATEGORIES.map((c) => c.id), ...(etat.mesMots.length ? [MES_MOTS] : [])];
  const toutes = ids.every((id) => etat.categories.includes(id));
  const n = ids.filter((id) => etat.categories.includes(id)).length;
  const resume = n === 0 ? "Aucune catégorie"
    : `${toutes ? "Toutes" : n === 1 ? nomCategorie(ids.find((id) => etat.categories.includes(id))) : `${n} catégories`}, ${pluriel(pairesChoisies().length, "paire")}`;
  const combien = (id) => (CATEGORIES.find((c) => c.id === id)?.paires ?? etat.mesMots).length;
  return repliable("mots", "Mots", resume,
    h("div", { class: "etiquettes" }, ids.map((id) =>
      h("label", {},
        h("input", {
          type: "checkbox", id: `cat-${id}`, checked: etat.categories.includes(id),
          onchange: (e) => {
            etat.categories = e.target.checked ? [...etat.categories, id] : etat.categories.filter((c) => c !== id);
            rafraichir();
          },
        }),
        h("span", {}, nomCategorie(id), h("small", {}, String(combien(id))))))),
    discret(toutes ? "Tout décocher" : "Tout cocher", () => {
      etat.categories = toutes ? [] : ids;
      rafraichir();
    }, { id: "toutes" }));
}

function roles() {
  const c = composition();
  const imposteurs = (n) => pluriel(n, "imposteur");
  const resume = [...(etat.mode === "secret" ? [imposteurs(c.blancs)]
    : [c.imposteurs && imposteurs(c.imposteurs), c.blancs && `${c.blancs} M. Blanc`]),
  etat.juge && "Juge", etat.vengeur && "Vengeur"].filter(Boolean).join(", ");
  return repliable("roles", "Rôles", resume,
    etat.mode === "proches"
      ? [compteur("imposteurs", "Imposteurs", "Un mot voisin"), compteur("blancs", "M. Blanc", "Aucun mot, il improvise")]
      : compteur("blancs", "Imposteurs", "Aucun mot, ils improvisent"),
    c.imposteurs > 0 && bascule("averti", "Avertir les imposteurs", "Ils savent que leur mot n'est pas celui des autres."),
    c.blancs > 0 && h("label", { class: "bascule" },
      h("input", {
        type: "checkbox", id: "indice", checked: etat.indice[etat.mode],
        onchange: (e) => { etat.indice[etat.mode] = e.target.checked; rafraichir(); },
      }),
      h("span", {}, h("strong", {}, "Donner la catégorie à qui n'a pas de mot"),
        h("small", {}, etat.indice[etat.mode]
          ? "Il peut alors être le premier à parler."
          : "Sans elle, il ne parle jamais en premier."))),
    !etat.auto && discret("Revenir au conseil", () => { etat.auto = true; rafraichir(); }),
    h("p", { class: "note" }, "Rôles spéciaux, donnés en secret en plus du mot :"),
    bascule("juge", "Juge", "En cas d'égalité, il se montre et choisit qui sort."),
    bascule("vengeur", "Vengeur", "S'il est éliminé, il emporte quelqu'un avec lui."));
}

const versionDuJeu = () => choix("mode", "Version du jeu", [
  ["proches", "Mots proches", `Les imposteurs reçoivent un mot voisin, et ${etat.averti ? "le savent" : "l'ignorent"}.`],
  ["secret", "Mot secret", "Tout le monde a le même mot, sauf l'imposteur, qui n'a rien."],
], etat.mode, (v) => { etat.mode = v; etat.auto = true; }, "cartes");

const minuterie = () => repliable("minuteur", "Minuteur",
  [etat.minuteur && `${etat.minuteur} min`, etat.parole && `${etat.parole} s chacun`].filter(Boolean).join(", ") || "Sans",
  h("p", { class: "note" }, "Pour toute la discussion"),
  choix("minuteur", "Minuteur de discussion", [[0, "Sans"], [1, "1 min"], [2, "2 min"], [3, "3 min"], [5, "5 min"]],
    etat.minuteur, (v) => { etat.minuteur = v; }, "segments"),
  h("p", { class: "note" }, "Pour l'indice de chaque joueur"),
  choix("parole", "Temps de parole de chaque joueur", [[0, "Sans"], [15, "15 s"], [30, "30 s"], [45, "45 s"], [60, "60 s"]],
    etat.parole, (v) => { etat.parole = v; }, "segments"));

const tours = () => repliable("tours", "Tours avant le vote", String(etat.tours),
  choix("tours", "Tours de parole avant chaque vote", [[1, "1 tour"], [2, "2 tours"], [3, "3 tours"]], etat.tours, (v) => { etat.tours = v; }, "segments"),
  bascule("noter", "Noter les indices", "Quelqu'un écrit ce que chacun dit, pour le relire au moment du vote."));

const modeDeVote = () => repliable("vote", "Vote", (etat.vote === "secret" ? "Secret" : "À main levée") + (etat.courte ? ", un seul" : ""),
  choix("vote", "Façon de voter", [
    ["main", "À main levée", "Vous pointez tous quelqu'un du doigt."],
    ["secret", "Secret", "Le téléphone passe, puis il compte les voix."],
  ], etat.vote, (v) => { etat.vote = v; }, "cartes"),
  bascule("courte", "Un seul vote", "La partie s'arrête au premier éliminé. S'il n'avait pas le bon mot, les citoyens gagnent."));

/** Les joueurs des fois précédentes qui ne sont pas assis, les plus fidèles d'abord. */
const dejaVenus = () => etat.palmares.joueurs
  .filter((j) => !etat.joueurs.some((k) => moteur.memeNom(k.nom, j.nom)))
  .toSorted((a, b) => b.parties - a.parties || a.nom.localeCompare(b.nom, "fr"));

const carriere = (j) => (j.parties ? `${pluriel(j.parties, "partie")}, ${pluriel(j.points, "point")}` : "Aucune partie finie");

function connus() {
  const oublier = (j) => {
    const b = bouton("×", () => {
      if (b.classList.contains("danger")) {
        oublierJoueur(j);
        return rafraichir();
      }
      b.className = "danger";
      b.textContent = "Oublier ?";
    }, { class: "rond", "aria-label": `Oublier ${j.nom} et ses scores` });
    return b;
  };
  return repliable("connus", "Déjà venus", String(dejaVenus().length),
    h("ul", { class: "joueurs tables" }, dejaVenus().map((j) => h("li", {},
      bouton(h("span", {}, h("strong", {}, j.nom), " ", h("small", {}, carriere(j))), () => ajouterJoueur(j.nom), { "aria-label": `Asseoir ${j.nom} ${carriere(j)}` }),
      oublier(j)))));
}

const resumeDeTable = ({ mode, categories: choisies }) => {
  const n = CATEGORIES.filter((c) => choisies.includes(c.id)).length;
  return `${mode === "secret" ? "Mot secret" : "Mots proches"}, ${n === CATEGORIES.length ? "tous les mots" : choisies.length === 1 ? nomCategorie(choisies[0]).toLowerCase() : pluriel(choisies.length, "catégorie")}`;
};

/** Ceux qui jouent souvent ensemble : un appui et ils sont assis. */
function tables() {
  const nom = h("input", { id: "nom-table", maxlength: "20", placeholder: "Famille, bureau…", "aria-label": "Nom de la table à garder", autocomplete: "off", enterkeyhint: "done" });
  const garder = (e) => {
    e.preventDefault();
    const n = nom.value.trim().replace(/\s+/g, " ");
    if (!n) return nom.focus();
    etat.tables = [{ nom: n, joueurs: etat.joueurs.map((j) => j.nom), reglages: reglagesDe(etat) },
      ...etat.tables.filter((t) => t.nom.toLowerCase() !== n.toLowerCase())];
    rafraichir();
  };
  const asseoir = (t) => {
    garderAvant(`« ${t.nom} » est à table${t.reglages ? ", avec ses réglages" : ""}.`);
    if (t.reglages) {
      retrait.reglages = reglagesDe(etat);
      Object.assign(etat, structuredClone(t.reglages));
    } else if (!etat.joueurs.length) retrait = null;
    messageJoueur = "";
    etat.joueurs = t.joueurs.map((j) => ({ nom: j, points: pointsDuSoir(j) }));
    changementDeTable();
    deplies.delete("tables");
    rafraichir();
    scrollTo(0, 0);
  };
  return repliable("tables", "Tables gardées", etat.tables.length ? String(etat.tables.length) : "Aucune",
    etat.tables.length > 0 && h("ul", { class: "joueurs tables" }, etat.tables.map((t, i) => h("li", {},
      bouton(h("span", {}, h("strong", {}, t.nom), " ", h("small", {}, t.joueurs.join(", ")), t.reglages && h("small", {}, resumeDeTable(t.reglages))), () => asseoir(t), { "aria-label": `Asseoir ${t.nom} ${t.joueurs.join(", ")} ${t.reglages ? resumeDeTable(t.reglages) : ""}`.trim() }),
      bouton("×", () => { etat.tables.splice(i, 1); rafraichir(); }, { class: "rond", "aria-label": `Oublier la table ${t.nom}` })))),
    etat.joueurs.length >= moteur.JOUEURS_MIN && h("p", { class: "note" }, "Garde les joueurs assis et les réglages du moment. Un nom déjà pris remplace l'ancienne table."),
    etat.joueurs.length >= moteur.JOUEURS_MIN && h("form", { class: "ajout", onsubmit: garder }, nom, h("button", { class: "second" }, "Garder")));
}

function distribuer() {
  retrait = null;
  const { paire, vues } = moteur.choisirPaire(pairesChoisies(), etat.vues);
  etat.vues = vues;
  etat.palmares = moteur.connaitre(etat.palmares, etat.joueurs.map((j) => j.nom));
  etat.partie = moteur.creerPartie(etat.joueurs.map((j) => j.nom), paire,
    { mode: etat.mode, ...composition(), indice: etat.indice[etat.mode], pouvoirs: { juge: etat.juge, vengeur: etat.vengeur },
      courte: etat.courte, averti: etat.averti, ouvreur: etat.ouvreur });
  etat.ouvreur = etat.partie.joueurs[etat.partie.premier].nom;
  etat.nouveautes = NOUVEAUTES.version; // on joue : l'annonce a fait son temps
  aller("distribution", { joueur: 0 });
}

/** Au-delà de huit heures sans jouer, c'est sans doute une autre soirée : on le propose, sans rien effacer. */
const PAUSE = 8 * 3_600_000;
const remettreAZero = () => { nouvelleSoiree(); rafraichir(); };

function preparation() {
  const n = etat.joueurs.length;
  if (!n && etat.tables.length) deplies.add("tables");
  if (n < moteur.JOUEURS_MIN) deplies.add("connus");
  const manque = moteur.JOUEURS_MIN - n;
  const pret = manque <= 0 && pairesChoisies().length > 0;
  const nouveau = h("input", {
    id: "nouveau", placeholder: n ? "Encore quelqu'un ?" : "Prénom du premier joueur", maxlength: "16",
    "aria-label": "Prénom du joueur à ajouter", autocomplete: "off", autocapitalize: "words", enterkeyhint: "enter",
  });
  return [
    barre(discret("Retour", () => aller("accueil"))),
    titre("La table"),
    h("section", {},
      h("p", { class: "note" }, "Dans l'ordre où vous êtes assis, de 3 à 20 joueurs."),
      h("ol", { class: "joueurs" }, etat.joueurs.map(ligneJoueur)),
      n < moteur.JOUEURS_MAX && h("form", {
        class: "ajout",
        onsubmit: (e) => { e.preventDefault(); ajouterJoueur(nouveau.value); },
      }, nouveau, h("button", { class: "second" }, "Ajouter")),
      h("p", { class: "alerte", role: "status" }, messageJoueur),
      retrait && h("div", { class: "retrait", role: "status" }, h("span", {}, retrait.texte),
        discret("Annuler", () => {
          const { joueurs, partie, ecran: reprise, reglages: avant } = retrait;
          Object.assign(etat, { joueurs, partie, ecran: reprise }, avant);
          retrait = null;
          rafraichir();
        }, { id: "annuler" })),
      aDesPoints() && (Date.now() - etat.soiree.derniere > PAUSE && etat.soiree.derniere > 0
        ? h("div", { class: "retrait" }, h("span", {}, `Les points datent du ${jour(etat.soiree.derniere)}.`), discret("Repartir de zéro", remettreAZero))
        : discret("Remettre les points à zéro", remettreAZero)),
      (n >= moteur.JOUEURS_MIN || etat.tables.length > 0 || dejaVenus().length > 0) && h("div", { class: "groupe" },
        dejaVenus().length > 0 && n < moteur.JOUEURS_MAX && connus(),
        (n >= moteur.JOUEURS_MIN || etat.tables.length > 0) && tables())),
    h("section", {},
      h("h2", {}, "Version du jeu"),
      versionDuJeu()),
    h("section", { class: "groupe" }, roles(), categories(), minuterie(), tours(), modeDeVote()),
    h("div", { class: "pied" },
      principal(manque > 0 ? `Encore ${pluriel(manque, "joueur")}`
        : pret ? "Distribuer les mots" : "Choisis au moins une catégorie", distribuer, { disabled: !pret })),
  ];
}

/* ---------- Distribution : maintenir pour voir ---------- */

const POUVOIRS = {
  juge: "Et tu es Juge : tu tranches les égalités.",
  vengeur: "Et tu es Vengeur : si tu sors, tu emportes quelqu'un.",
};
const carteDe = (i) => ({ ...moteur.carte(etat.partie, i), pouvoir: etat.partie.joueurs[i].pouvoir });

/** Le mot n'est à l'écran que pendant l'appui. `fait` est appelé après chaque lecture. */
function voirMot({ mot, indice, averti, pouvoir }, fait) {
  const zone = h("div", { class: "carte", "aria-live": "assertive" });
  const fenetre = h("div", { class: "fenetre" }, zone, h("div", { class: "volet g" }), h("div", { class: "volet d" }));
  let visible = false;

  const montrer = () => {
    if (visible) return;
    visible = true;
    fenetre.classList.add("ouverte");
    zone.replaceChildren(...(mot
      ? [h("small", {}, "Ton mot"), grandMot(mot, "mot")]
      : [h("small", {}, "Tu n'as pas de mot"), grandMot(nomRole("blanc", etat.partie.mode), "mot"),
        h("p", {}, indice ? `La catégorie : ${nomCategorie(indice).toLowerCase()}.` : "Écoute, improvise, et devine le mot des autres.")]));
    if (averti) zone.append(h("p", { class: "pouvoir" }, "Tu es l'imposteur : les autres ont un mot voisin."));
    if (pouvoir) zone.append(h("p", { class: "pouvoir" }, POUVOIRS[pouvoir]));
    tenir(zone);
    vibrer(15);
  };
  const cacher = () => {
    if (!visible) return;
    visible = false;
    fenetre.classList.remove("ouverte");
    zone.replaceChildren();
    fait?.();
  };

  const touche = (e) => e.key === " " || e.key === "Enter";
  const pave = h("button", {
    type: "button", class: "pave",
    onpointerdown: (e) => { e.preventDefault(); pave.setPointerCapture(e.pointerId); montrer(); },
    onpointerup: cacher, onpointercancel: cacher, onlostpointercapture: cacher,
    oncontextmenu: (e) => e.preventDefault(),
    onkeydown: (e) => { if (touche(e)) { e.preventDefault(); if (!e.repeat) montrer(); } },
    onkeyup: (e) => { if (touche(e)) { e.preventDefault(); cacher(); } },
    // Lecteur d'écran : il ne sait pas maintenir, une activation montre, la suivante cache.
    onclick: (e) => { if (e.detail === 0) (visible ? cacher : montrer)(); },
    onblur: cacher,
  }, "Maintiens pour voir");

  addEventListener("blur", cacher);
  document.addEventListener("visibilitychange", cacher);
  menage.push(() => {
    visible = false;
    removeEventListener("blur", cacher);
    document.removeEventListener("visibilitychange", cacher);
  });
  return { fenetre, pave };
}

function distribution({ joueur }) {
  const { joueurs } = etat.partie;
  const dernier = joueur === joueurs.length - 1;
  const suite = principal(dernier ? "C'est retenu, on commence" : `C'est retenu, à ${joueurs[joueur + 1].nom}`,
    () => (dernier ? aller("discussion") : aller("distribution", { joueur: joueur + 1 })));
  // Le bouton n'arrive qu'après la première lecture. Il est ajouté, pas seulement rendu visible :
  // sinon les lecteurs d'écran d'Android ne le voient jamais.
  const place = h("div", { class: "place" });
  const { fenetre, pave } = voirMot(carteDe(joueur), () => {
    if (suite.isConnected) return;
    place.append(suite);
    racine.classList.add("lu");
  });
  return [
    barre(quitter(), h("span", {}, `${joueur + 1} sur ${joueurs.length}`)),
    h("p", { class: "passe" }, "Le téléphone est pour"),
    h("h1", { tabindex: "-1" }, grandMot(joueurs[joueur].nom, "nom")),
    fenetre,
    h("div", { class: "pied" }, pave, place),
  ];
}

/* ---------- Discussion ---------- */

/** Temps restant de la manche : revoir son mot met en pause, sans tout remettre au début. */
let chrono = { manche: null, reste: 0 };

function minuteur(minutes) {
  const p = etat.partie;
  const manche = [p.motCitoyen, p.motImposteur, p.manche, p.tour, minutes].join("|");
  let reste = chrono.manche === manche ? chrono.reste : minutes * 60_000, fin = null, horloge = null;
  const cadran = h("output", { role: "timer" });
  const entame = reste < minutes * 60_000;
  const commande = bouton(reste <= 0 ? "Relancer" : entame ? "Reprendre" : "Lancer", basculer, { class: "second" });
  const montrer = () => {
    const s = Math.ceil(reste / 1000);
    cadran.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };
  function arreter() { clearInterval(horloge); horloge = null; }
  function basculer() {
    preparerSon();
    if (horloge) {
      reste = fin - Date.now();
      arreter();
      commande.textContent = "Reprendre";
      return;
    }
    if (reste <= 0) reste = minutes * 60_000;
    fin = Date.now() + reste;
    commande.textContent = "Pause";
    horloge = setInterval(() => {
      reste = Math.max(0, fin - Date.now());
      montrer();
      if (reste > 0) return;
      arreter();
      commande.textContent = "Relancer";
      vibrer([200, 100, 200, 100, 400]);
      jouer("minuteur");
    }, 200);
    montrer();
  }
  menage.push(() => {
    if (horloge) reste = Math.max(0, fin - Date.now());
    arreter();
    chrono = { manche, reste };
  });
  montrer();
  return h("div", { class: "minuteur" }, cadran, commande);
}

function discussion() {
  const p = etat.partie;
  const tour = p.tour ?? 1;
  const reste = etat.tours - tour;
  const voter = () => (etat.vote === "secret" ? aller("urne", { voix: [] }) : aller("vote"));
  const minutes = etat.minuteur > 0 && minuteur(etat.minuteur);
  return [
    barre(quitter(), h("span", {}, etat.tours > 1 ? `Manche ${p.manche}, tour ${tour}` : `Manche ${p.manche}`)),
    ...parole(),
    minutes,
    h("div", { class: "pied" },
      reste > 0 ? principal(`Passer au tour ${tour + 1}`, () => {
        etat.partie = moteur.tourSuivant(etat.partie);
        aller("discussion");
      }) : principal("Passer au vote", voter),
      h("div", { class: "deux" },
        reste > 0 && discret("Voter tout de suite", voter),
        discret("Un souci ?", () => aller("oubli")))),
  ];
}

/** Le temps de parole d'un joueur. Une fois lancé, il repart tout seul à chaque joueur. */
function sablier(secondes) {
  let fin = null, horloge = null, lance = false;
  const cadran = h("output", { role: "timer", "aria-label": "Temps de parole" });
  const commande = bouton("C'est parti", () => {
    preparerSon();
    lance = !horloge;
    repartir();
  }, { class: "second" });
  const boite = h("div", { class: "minuteur sablier" }, cadran, commande);
  const arreter = () => { clearInterval(horloge); horloge = null; };
  const montrer = (s) => { cadran.textContent = `${s} s`; };
  function repartir() {
    arreter();
    boite.classList.remove("ecoule");
    commande.textContent = lance ? "Arrêter" : "C'est parti";
    montrer(secondes);
    if (!lance) return;
    fin = Date.now() + secondes * 1000;
    horloge = setInterval(() => {
      const s = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
      montrer(s);
      if (s > 0) return;
      arreter();
      boite.classList.add("ecoule");
      commande.textContent = "Relancer";
      vibrer([200, 100, 200]);
      jouer("minuteur");
    }, 200);
  }
  menage.push(arreter);
  repartir();
  return { boite, repartir, arreter };
}

/** Qui parle, ce qu'il dit et ce qui a été dit. Seul ce bloc change quand on note : le clavier et le minuteur restent en place. */
function parole() {
  const ordre = moteur.ordreDeParole(etat.partie);
  const nom = (i) => etat.partie.joueurs[i].nom;
  const consigne = h("p", {}, etat.partie.mode === "secret"
    ? "Chacun son tour, un indice sur le mot. Assez clair pour prouver qu'on le connaît, assez flou pour ne pas le donner à l'imposteur."
    : "Chacun son tour, un indice sur son mot. Assez clair pour les siens, assez flou pour les autres.");
  const entete = h("h1", { tabindex: "-1" });
  if (!etat.noter && !etat.parole) {
    entete.append(grandMot(nom(ordre[0]), "nom"), h("span", { class: "suite" }, "commence"));
    return [entete, consigne, h("ol", { class: "ordre" }, ordre.map((i) => h("li", {}, nom(i), dits(i))))];
  }
  let parle;
  const temps = etat.parole > 0 && sablier(etat.parole);
  const champ = h("input", { id: "indice-dit", maxlength: "40", autocomplete: "off", enterkeyhint: "next" });
  const passer = bouton(etat.noter ? "Passer" : "Au suivant", () => retenir(""), { class: etat.noter ? "discret" : "second" });
  const remarque = h("p", { class: "alerte", role: "status" });
  const liste = h("ol", { class: "ordre dits" });
  const saisie = h("form", { class: "ajout", onsubmit: (e) => { e.preventDefault(); if (champ.value.trim()) retenir(champ.value); else champ.focus(); } },
    etat.noter && champ, etat.noter && h("button", { class: "second" }, "Noter"), passer);
  const montrer = (choisi = moteur.aLuiDeParler(etat.partie)) => {
    parle = choisi;
    const fini = parle === undefined;
    entete.replaceChildren(...(fini ? ["Tout le monde a parlé"]
      : [grandMot(nom(parle), "nom"), h("span", { class: "suite" }, parle === ordre[0] ? "commence" : "donne un indice")]));
    saisie.hidden = fini;
    consigne.hidden = fini || parle !== ordre[0] || moteur.indicesDuJoueur(etat.partie, parle).length > 0;
    if (temps) {
      temps.boite.hidden = fini;
      if (fini) temps.arreter(); else temps.repartir();
    }
    if (!fini) {
      champ.value = "";
      champ.placeholder = `Ce que dit ${nom(parle)}`;
      champ.setAttribute("aria-label", `Indice ${de(nom(parle))}`);
    }
    liste.replaceChildren(...ordre.map((i) => h("li", { class: i === parle && "actuel" },
      bouton(h("span", {}, h("strong", {}, nom(i)), dits(i)), () => { montrer(i); champ.focus(); }, { "aria-label": [etat.noter ? `Noter l'indice ${de(nom(i))}` : `La parole à ${nom(i)}`, ...moteur.indicesDuJoueur(etat.partie, i)].join(", ") }))));
  };
  const retenir = (texte) => {
    const autre = texte && moteur.dejaDit(etat.partie, parle, texte);
    remarque.textContent = Number.isInteger(autre) ? `« ${texte.trim()} » a déjà été dit par ${nom(autre)}.` : "";
    etat.partie = moteur.noter(etat.partie, parle, texte);
    enregistrer(etat);
    montrer();
    if (parle === undefined) champ.blur();
  };
  montrer();
  return [entete, consigne, saisie, temps && temps.boite, remarque, liste];
}

function oubli({ joueur }) {
  const p = etat.partie;
  const revenir = () => aller("discussion");
  if (joueur === undefined)
    return [
      barre(discret("Retour", revenir)),
      titre("Un souci ?"),
      h("h2", {}, "Mot oublié"),
      h("p", {}, "Prends le téléphone et touche ton nom."),
      h("div", { class: "candidats" }, moteur.vivants(p).map((j) =>
        bouton(j.nom, () => aller("oubli", { joueur: j.i })))),
      pairesChoisies().length > 0 && h("section", { class: "inconnu" },
        h("h2", {}, "Mot inconnu, ou mots mal choisis ?"),
        h("p", {}, "On repart avec d'autres mots et d'autres rôles, sans toucher aux points."),
        bouton("Distribuer d'autres mots", distribuer, { class: "second" }),
        discret("Et ne plus jamais proposer ceux-là", () => {
          etat.ecartees.push(paireEnCours());
          if (pairesChoisies().length) distribuer(); else aller("preparation");
        })),
      h("section", { class: "inconnu" },
        h("h2", {}, "Autre chose ?"),
        h("div", { class: "groupe" },
          ligne("Quelqu'un doit partir", "La partie continue", () => aller("depart")),
          ligne("Relire les règles", "", () => aller("regles", { de: "oubli" })))),
    ];
  const { fenetre, pave } = voirMot(carteDe(joueur));
  return [
    barre(discret("Retour", revenir)),
    h("p", { class: "passe" }, "Le téléphone est pour"),
    h("h1", { tabindex: "-1" }, grandMot(p.joueurs[joueur].nom, "nom")),
    fenetre,
    h("div", { class: "pied" }, pave, principal("Reprendre la discussion", revenir)),
  ];
}

/** Quelqu'un s'en va. `sorti` : { nom, role, mode, juge, reste, mots }, une fois que c'est fait. */
function depart({ sorti }) {
  const p = etat.partie;
  if (sorti) {
    const { nom, role, mode, juge: etaitJuge, reste, mots } = sorti;
    return [
      barre(p ? quitter() : discret("Accueil", () => aller("accueil"))),
      h("p", { class: "passe" }, `${nom} s'en va, et était`),
      h("h1", { tabindex: "-1", class: "role" }, grandMot(nomRole(role, mode), "mot")),
      h("p", {}, p
        ? `Encore ${pluriel(reste, "adversaire")} à démasquer.${etaitJuge ? " Et plus de Juge pour trancher les égalités." : ""}`
        : "Ce départ déciderait de la partie : elle s'arrête là, et personne ne marque de points."),
      mots && h("p", {}, `Les mots étaient ${mots}.`),
      h("div", { class: "pied" }, p
        ? principal("Continuer la partie", () => aller("discussion"))
        : principal("Revenir à la table", () => aller("preparation"))),
    ];
  }
  let elu = null;
  const valider = bouton("Choisis quelqu'un", () => {
    const suite = moteur.partir(p, elu.i);
    const { nom, role, pouvoir } = elu;
    etat.joueurs = etat.joueurs.filter((j) => !moteur.memeNom(j.nom, nom));
    if (suite.arretee) changementDeTable(); else etat.partie = suite;
    aller("depart", { sorti: {
      nom, role, mode: p.mode, juge: pouvoir === "juge", reste: moteur.vivants(suite).filter((j) => j.role !== "citoyen").length,
      mots: suite.arretee && [...new Set([p.motCitoyen, ...(p.joueurs.some((j) => j.role === "imposteur") ? [p.motImposteur] : [])])].map((m) => `« ${m} »`).join(" et "),
    } });
  }, { class: "principal", disabled: true });
  return [
    barre(discret("Retour", () => aller("oubli"))),
    titre("Qui s'en va ?"),
    h("p", {}, "Son rôle est révélé à tous. Ses points restent acquis pour la soirée."),
    candidats(moteur.vivants(p), "Joueur qui s'en va", (j) => {
      elu = j;
      valider.disabled = false;
      valider.classList.add("danger");
      valider.textContent = `${j.nom} s'en va`;
    }),
    h("div", { class: "pied" }, valider),
  ];
}

/* ---------- Vote et révélation ---------- */

/** Ce qu'un joueur a dit depuis le début de la partie, si quelqu'un l'a noté. */
const dits = (i) => {
  const textes = moteur.indicesDuJoueur(etat.partie, i);
  return textes.length > 0 && h("small", { class: "dits" }, textes.join(", "));
};

/** Boutons radio des joueurs qu'on peut désigner ; `designer` reçoit celui qu'on touche. */
const candidats = (joueurs, titre, designer) =>
  h("div", { class: "candidats", role: "radiogroup", "aria-label": titre }, joueurs.map((j) => h("label", {},
    h("input", { type: "radio", name: "elu", onchange: () => designer(j) }), h("span", {}, j.nom, j.i !== undefined && dits(j.i)))));

/** `par` : le prénom du Vengeur qui l'emporte, sinon c'est le groupe. */
function sortir(i, par) {
  preparerSon();
  etat.partie = moteur.eliminer(etat.partie, i);
  compterLesPoints();
  jouer(calme.matches ? sonDuRole() : "suspense");
  aller("revelation", { par });
}
const sonDuRole = () => (etat.partie.joueurs[etat.partie.dernierElimine].role === "citoyen" ? "citoyen" : "adversaire");

const personneNeSort = () => {
  etat.partie = moteur.mancheSuivante(etat.partie);
  aller("discussion");
};

function vote() {
  const p = etat.partie;
  let elu = null;
  const valider = bouton("Désigne quelqu'un", () => sortir(elu), { class: "principal", disabled: true });
  return [
    barre(discret("Retour", () => aller("discussion")), h("span", {}, `Manche ${p.manche}`)),
    titre("Qui est éliminé ?"),
    h("p", {}, "Comptez jusqu'à trois et pointez tous quelqu'un du doigt.", p.courte && " Vous n'avez qu'un vote : si c'est un citoyen, vous avez perdu."),
    candidats(moteur.vivants(p), "Joueur éliminé", (j) => {
      elu = j.i;
      valider.disabled = false;
      valider.classList.add("danger");
      valider.textContent = `Éliminer ${j.nom}`;
    }),
    h("div", { class: "pied" }, valider, moteur.juge(p)
      ? discret("Égalité, au Juge de trancher", () => aller("juge"))
      : discret("Égalité, personne ne sort", personneNeSort)),
  ];
}

/** Égalité : le Juge se montre et choisit. `parmi` contient les ex aequo quand le téléphone a compté les voix. */
function juge({ parmi }) {
  const p = etat.partie;
  const { nom, i } = moteur.juge(p);
  let elu = null;
  const valider = bouton("Désigne quelqu'un", () => sortir(elu), { class: "principal", disabled: true });
  return [
    barre(discret("Retour", () => aller("discussion")), h("span", {}, `Manche ${p.manche}`)),
    h("p", { class: "passe" }, "Le Juge est"),
    h("h1", { tabindex: "-1" }, grandMot(nom, "nom")),
    h("p", {}, "À toi de trancher entre les ex aequo. Tout le monde sait maintenant qui tu es."),
    candidats(moteur.vivants(p).filter((j) => j.i !== i && (!parmi || parmi.includes(j.i))), "Choix du Juge", (j) => {
      elu = j.i;
      valider.disabled = false;
      valider.classList.add("danger");
      valider.textContent = `Éliminer ${j.nom}`;
    }),
    h("div", { class: "pied" }, valider, discret("Personne ne sort", personneNeSort)),
  ];
}

/** Vote secret : le téléphone passe. `voix` contient les choix déjà faits, `parmi` les ex aequo d'un second tour. */
function urne({ voix, parmi }) {
  const vivants = moteur.vivants(etat.partie);
  const votant = vivants[voix.length];
  let choisi = null;
  const valider = principal("Choisis quelqu'un", () => {
    const suite = [...voix, choisi];
    aller(suite.length < vivants.length ? "urne" : "depouillement", { voix: suite, parmi });
  }, { disabled: true });
  return [
    barre(discret("Annuler", () => aller("discussion")), h("span", {}, `${voix.length + 1} sur ${vivants.length}`)),
    h("p", { class: "passe" }, "Le téléphone est pour"),
    h("h1", { tabindex: "-1" }, grandMot(votant.nom, "nom")),
    h("p", {}, parmi ? "Second tour, entre les ex aequo. Personne ne verra ton choix." : "Qui ment, d'après toi ? Personne ne verra ton choix."),
    candidats(vivants.filter((j) => j.i !== votant.i && (!parmi || parmi.includes(j.i))), "Ton vote", (j) => {
      choisi = j.i;
      valider.disabled = false;
      valider.textContent = `Voter contre ${j.nom}`;
    }),
    h("div", { class: "pied" }, valider),
  ];
}

const enumerer = (noms) => (noms.length > 1 ? `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}` : noms[0]);

function depouillement({ voix, parmi }) {
  const p = etat.partie;
  const { compte, tete } = moteur.depouiller(voix);
  const nom = (i) => p.joueurs[i].nom;
  const egalite = tete.length > 1;
  return [
    barre(discret("Annuler", () => aller("discussion")), h("span", {}, `Manche ${p.manche}`)),
    titre(egalite ? "Égalité" : "Le vote est fait"),
    h("p", {}, egalite ? `${enumerer(tete.map(nom))} ont ${compte[0][1]} voix chacun.` : `${nom(tete[0])} est le plus désigné.`),
    h("ol", { class: "voix" }, compte.map(([i, n]) => h("li", { class: tete.includes(i) && "tete" },
      h("strong", {}, nom(i)), h("span", {}, `${n} voix`), h("i", { style: `--part:${n / compte[0][1]}` })))),
    h("div", { class: "pied" },
      !egalite && principal(`Éliminer ${nom(tete[0])}`, () => sortir(tete[0]), { class: "principal danger" }),
      egalite && moteur.juge(p) ? principal("Au Juge de trancher", () => aller("juge", { parmi: tete })) : [
        egalite && !parmi && principal("Voter entre eux", () => aller("urne", { voix: [], parmi: tete })),
        egalite && (parmi ? principal : discret)("Personne ne sort", personneNeSort)]),
  ];
}

function compterLesPoints() {
  if (!etat.partie.gagnants) return;
  etat.palmares = moteur.inscrire(etat.palmares, etat.partie);
  const maintenant = Date.now();
  etat.soiree = { ...moteur.inscrire(etat.soiree, etat.partie), depuis: etat.soiree.depuis || maintenant, derniere: maintenant };
  etat.joueurs.forEach((j) => { j.points = pointsDuSoir(j.nom); });
  const { mode, motCitoyen, motImposteur, gagnants, manche, joueurs, dernierElimine } = etat.partie;
  etat.carnet = [{
    le: maintenant, mode, mots: [motCitoyen, motImposteur], gagnants, manches: manche,
    seul: gagnants === "blanc" ? joueurs[dernierElimine].nom : null, menteurs: joueurs.filter((j) => j.role !== "citoyen").map((j) => j.nom),
  }, ...etat.carnet].slice(0, PARTIES_GARDEES);
}

function versLaFin() {
  preparerSon();
  jouer("victoire");
  aller("fin");
}

function trancher(trouve) {
  etat.partie = moteur.deviner(etat.partie, trouve);
  compterLesPoints();
  if (etat.partie.gagnants) versLaFin();
  else {
    etat.partie = moteur.mancheSuivante(etat.partie);
    aller("discussion");
  }
}

function tentative(nom) {
  const champ = h("input", { id: "proposition", maxlength: "40", autocomplete: "off", autocorrect: "off", enterkeyhint: "send", "aria-label": "Le mot des citoyens" });
  const bloc = h("div", { class: "tentative" });
  const proposer = (e) => {
    e.preventDefault();
    const essai = champ.value.trim();
    if (!essai) return champ.focus();
    if (moteur.motTrouve(etat.partie, essai)) return trancher(true);
    bloc.replaceChildren(
      h("p", { role: "status" }, h("strong", {}, `« ${essai} »`), " n'est pas le mot."),
      principal("Continuer", () => trancher(false)),
      discret("Le groupe l'accepte quand même", () => trancher(true)));
    bloc.querySelector("button").focus();
  };
  bloc.append(
    h("p", {}, `Dernière chance ${de(nom)} : trouver le mot des citoyens et gagner seul la partie.`),
    h("form", { class: "ajout", onsubmit: proposer }, champ, h("button", { class: "second" }, "Proposer")),
    discret("Je ne sais pas", () => trancher(false)));
  return bloc;
}

/** Le Vengeur choisit qui l'accompagne. */
function vengeance(nom) {
  let elu = null;
  const valider = bouton("Choisis quelqu'un", () => sortir(elu, nom), { class: "principal", disabled: true });
  return h("div", { class: "tentative" },
    h("p", {}, `${nom} avait aussi le rôle de Vengeur, et emporte quelqu'un.`),
    candidats(moteur.vivants(etat.partie), "Qui l'accompagne", (j) => {
      elu = j.i;
      valider.disabled = false;
      valider.textContent = `Emporter ${j.nom}`;
    }),
    valider);
}

const calme = matchMedia("(prefers-reduced-motion: reduce)");
/** Le temps de retenir son souffle entre le vote et le rôle. */
const suspense = () => ecran.nom === "revelation" && !ecran.vu && !calme.matches;

function revelation() {
  const p = etat.partie;
  const j = p.joueurs[p.dernierElimine];
  if (suspense()) {
    const attente = setTimeout(() => { vibrer(60); jouer(sonDuRole()); aller("revelation", { vu: true }); }, 1600);
    menage.push(() => clearTimeout(attente));
    return [
      barre(quitter(), h("span", {}, `Manche ${p.manche}`)),
      h("p", { class: "passe" }, ecran.par ? `${ecran.par} emporte` : "Le groupe élimine"),
      h("h1", { tabindex: "-1" }, grandMot(j.nom, "nom")),
      rangee(["blanc"], "attente"),
    ];
  }
  const restants = moteur.vivants(p).filter((v) => v.role !== "citoyen").length;
  const devine = moteur.doitDeviner(p), venge = moteur.doitVenger(p);
  return [
    barre(quitter(), h("span", {}, `Manche ${p.manche}`)),
    h("p", { class: "passe" }, `${j.nom} était`),
    h("h1", { tabindex: "-1", class: "role" }, grandMot(nomRole(j.role, p.mode), "mot")),
    devine ? tentative(j.nom) : venge ? vengeance(j.nom)
      : !p.gagnants && h("p", {}, `Encore ${pluriel(restants, "adversaire")} à démasquer.${j.pouvoir === "juge" ? " Et plus de Juge pour trancher les égalités." : ""}`),
    rangee([figure(j.role, p.mode)]),
    !devine && !venge && h("div", { class: "pied" }, p.gagnants
      ? principal("Voir le résultat", versLaFin)
      : principal("Manche suivante", () => {
        etat.partie = moteur.mancheSuivante(p);
        aller("discussion");
      })),
  ];
}

/* ---------- Fin ---------- */

function fin() {
  const p = etat.partie;
  const gains = moteur.pointsDeLaPartie(p);
  const seul = p.joueurs.filter((j) => j.role !== "citoyen").length === 1;
  const annonce = {
    citoyens: "Les citoyens gagnent",
    imposteurs: seul ? "L'imposteur gagne" : "Les imposteurs gagnent",
    blanc: `${p.joueurs[p.dernierElimine ?? 0].nom} a trouvé le mot`,
  }[p.gagnants];
  const classement = p.joueurs
    .map((j, i) => ({ ...j, i, gain: gains[i], total: pointsDuSoir(j.nom) }))
    .sort((a, b) => b.total - a.total);
  return [
    barre(quitter()),
    titre(annonce, "annonce"),
    rangee(p.joueurs.filter((_, i) => gains[i] > 0).slice(0, 7).map((j) => figure(j.role, p.mode))),
    h("div", { class: "bilan" }, h("dl", { class: "mots" },
      h("div", {}, h("dt", {}, "Mot des citoyens"), h("dd", {}, p.motCitoyen)),
      p.joueurs.some((j) => j.role === "imposteur") &&
        h("div", {}, h("dt", {}, "Mot des imposteurs"), h("dd", {}, p.motImposteur))),
    h("table", {},
      h("caption", {}, "Classement"),
      h("thead", {}, h("tr", {}, ["Joueur", "Gagné", "Total"].map((t) => h("th", { scope: "col" }, t)))),
      h("tbody", {}, classement.map((j) => h("tr", {},
        h("th", { scope: "row" }, j.nom, h("small", { class: j.role }, nomRole(j.role, p.mode) + (j.pouvoir ? `, ${NOMS_POUVOIRS[j.pouvoir]}` : "")), dits(j.i)),
        h("td", {}, j.gain ? `+${j.gain}` : ""),
        h("td", {}, String(j.total)))))),
      recit(p),
      ecarter()),
    h("div", { class: "pied" },
      principal("Rejouer", distribuer, { disabled: pairesChoisies().length === 0 }),
      h("div", { class: "deux" },
        discret("Table et réglages", () => aller("preparation")),
        partiesDuSoir() > 1 ? discret("La soirée", () => aller("soiree", { de: "fin" }))
          : discret("Palmarès", () => aller("palmares", { de: "fin" })))),
  ];
}

const NOMS_POUVOIRS = { juge: "Juge", vengeur: "Vengeur" };

/** La partie manche par manche. Rien à raconter quand tout s'est joué d'un coup, sans indice noté. */
function recit(p) {
  const notes = (p.indices ?? []).filter((d) => d.texte);
  if (!p.sorties || (p.manche === 1 && !notes.length && p.sorties.length < 2)) return null;
  const nom = (i) => p.joueurs[i].nom;
  const sortie = ({ i, par, parti }) => {
    const role = nomRole(p.joueurs[i].role, p.mode);
    if (parti) return h("p", {}, h("strong", {}, `${nom(i)} s'en va`), ` : ${role}.`);
    return h("p", {}, h("strong", {}, Number.isInteger(par) ? `${nom(par)} emporte ${nom(i)}` : `${nom(i)} sort`), ` : ${role}.`);
  };
  return repliable("recit", "Revoir la partie", pluriel(p.manche, "manche"),
    h("ol", { class: "recit" }, Array.from({ length: p.manche }, (_, k) => k + 1).map((manche) => {
      const sorties = p.sorties.filter((s) => s.manche === manche);
      return h("li", {},
        h("h3", {}, `Manche ${manche}`),
        h("ul", {}, notes.filter((d) => d.manche === manche).map((d) => h("li", {}, h("span", {}, nom(d.i)), ` ${d.texte}`))),
        sorties.map(sortie),
        sorties.every((s) => s.parti) && h("p", {}, "Égalité, personne ne sort."),
        manche === p.manche && p.gagnants === "blanc" && h("p", {}, `${nom(p.dernierElimine)} trouve le mot.`));
    })));
}

/** Une paire ratée ne doit pas gâcher deux soirées. */
function ecarter() {
  const cle = paireEnCours();
  const deja = etat.ecartees.includes(cle);
  return bouton(deja ? "Ces mots ne reviendront plus. Annuler" : "Mots mal choisis ? Ne plus les proposer", () => {
    if (deja) reprendre(cle); else etat.ecartees = [...etat.ecartees, cle];
    rafraichir();
  }, { class: "discret", id: "ecarter" });
}

/* ---------- Palmarès ---------- */

/** Une ligne qui efface : il faut la toucher deux fois. */
function effacement(nom, valeur, action, props = {}) {
  let sur = false;
  const l = ligne(nom, valeur, () => {
    if (sur) return action();
    sur = true;
    l.classList.add("danger");
    l.firstChild.textContent = "Toucher encore pour effacer";
  }, props);
  return l;
}

/** Les titres d'honneur : le premier pour ce compte, ou tous les ex aequo ; personne tant que le compte est à zéro. */
function honneurs(joueurs) {
  const pour = (nom, cle, aide) => {
    const max = Math.max(0, ...joueurs.map((j) => j[cle]));
    return max > 0 && { nom, qui: enumerer(joueurs.filter((j) => j[cle] === max).slice(0, 3).map((j) => j.nom)), aide: aide(max) };
  };
  return [
    pour("Le plus grand mytho", "reussites", (n) => `${pluriel(n, "partie gagnée", "parties gagnées")} en mentant`),
    pour("Le plus démasqué", "demasque", (n) => `${pluriel(n, "élimination")} sans avoir le bon mot`),
  ].filter(Boolean);
}
const titres = (joueurs) => h("dl", { class: "titres" }, honneurs(joueurs).map(({ nom, qui, aide }) =>
  h("div", {}, h("dt", {}, nom), h("dd", {}, qui, h("small", {}, aide)))));

/** Le podium depuis la dernière remise à zéro, à envoyer à ceux qui ont joué. */
function soiree() {
  const s = etat.soiree, total = partiesDuSoir();
  const classes = s.joueurs.filter((j) => j.parties || j.points).toSorted((a, b) => b.points - a.points || a.nom.localeCompare(b.nom, "fr"));
  const rang = (j) => 1 + classes.filter((k) => k.points > j.points).length;
  const points = (j) => pluriel(j.points, "point");
  const quand = s.depuis ? `du ${jour(s.depuis)}` : "";
  const texte = [`Notre soirée Mytho ${quand}, ${pluriel(total, "partie")}`,
    ...classes.map((j) => `${rang(j)}. ${j.nom}, ${points(j)}`),
    ...honneurs(s.joueurs).map(({ nom, qui, aide }) => `${nom} : ${qui} (${aide})`),
    `Pour jouer : https://${ADRESSE}/`].join("\n");
  return [
    barre(discret("Retour", retour)),
    titre("La soirée"),
    h("p", {}, total ? `${pluriel(total, "partie")} depuis le ${jour(s.depuis)}.` : "Elle se racontera après la première partie."),
    total > 0 && h("ol", { class: "podium" }, classes.slice(0, 3).map((j) => h("li", { class: `rang-${rang(j)}` },
      rangee(["citoyen"]), h("strong", {}, j.nom), h("small", {}, points(j)), h("span", { class: "marche" }, String(rang(j)))))),
    total > 0 && classes.length > 3 && h("ol", { class: "suivants" }, classes.slice(3).map((j) => h("li", {},
      h("span", {}, String(rang(j))), h("strong", {}, j.nom), h("small", {}, points(j))))),
    total > 0 && titres(s.joueurs),
    total > 0 && envoyer("Envoyer le bilan", texte, "Copier le bilan", "Bilan copié, colle-le dans un message", "principal"),
    total > 0 && h("div", { class: "groupe" },
      ecran.de !== "palmares" && ligne("Palmarès", "Toutes les soirées", () => aller("palmares", { de: "soiree", puis: ecran.de })),
      effacement("Nouvelle soirée", "Points à zéro, le palmarès reste", () => {
      nouvelleSoiree();
      rafraichir();
    }, { id: "nouvelle-soiree" })),
  ];
}

function palmares() {
  const { citoyens, imposteurs, blanc, joueurs } = etat.palmares;
  const total = citoyens + imposteurs + blanc;
  const fois = (n) => (n > 1 ? `${n} fois` : "une fois");
  return [
    barre(discret("Retour", retour)),
    titre("Palmarès"),
    !total && h("p", {}, "Il se remplira à la fin de la première partie."),
    total > 0 && h("dl", { class: "chiffres" },
      [[total, total > 1 ? "parties" : "partie"], [citoyens, "aux citoyens"], [imposteurs + blanc, "aux menteurs"]]
        .map(([n, quoi]) => h("div", {}, h("dt", {}, quoi), h("dd", {}, nombre.format(n))))),
    ((partiesDuSoir() > 0 && ecran.de !== "soiree") || etat.carnet.length > 0) && h("div", { class: "groupe" },
      partiesDuSoir() > 0 && ecran.de !== "soiree" && ligne("La soirée", pluriel(partiesDuSoir(), "partie"), () => aller("soiree", { de: "palmares", puis: ecran.de })),
      etat.carnet.length > 0 && ligne("Le carnet", "Partie par partie", () => aller("carnet", { de: "palmares", puis: ecran.de }))),
    total > 0 && titres(joueurs),
    total > 0 && h("div", { class: "bilan" }, h("table", {},
      h("caption", {}, "Palmarès des joueurs"),
      h("thead", {}, h("tr", {}, ["Joueur", "Parties", "Points"].map((t) => h("th", { scope: "col" }, t)))),
      h("tbody", {}, joueurs.filter((j) => j.parties).toSorted((a, b) => b.points - a.points || a.parties - b.parties).map((j) => h("tr", {},
        h("th", { scope: "row" }, bouton(j.nom, () => aller("fiche", { prenom: j.nom, de: "palmares", puis: ecran.de }), { class: "lien" }), h("small", { class: "citoyen" },
          [pluriel(j.gagnees, "gagnée"), j.mytho && `menteur ${fois(j.mytho)}`].filter(Boolean).join(", "))),
        h("td", {}, String(j.parties)),
        h("td", {}, nombre.format(j.points))))))),
    total > 0 && h("div", { class: "groupe" }, effacement("Effacer le palmarès", "Le carnet et les joueurs déjà venus aussi", () => {
      etat.palmares = moteur.palmaresVide();
      etat.carnet = [];
      rafraichir();
    }, { id: "effacer-palmares" })),
  ];
}

/** Les parties passées, jour par jour. */
function carnet() {
  const jours = new Map();
  for (const p of etat.carnet) jours.set(jour(p.le), [...(jours.get(jour(p.le)) ?? []), p]);
  const issue = (p) => ({ citoyens: "Les citoyens gagnent", imposteurs: "Les menteurs gagnent", blanc: `${p.seul} trouve le mot` }[p.gagnants])
    + (p.manches === 1 ? " au premier vote." : ` à la manche ${p.manches}.`);
  return [
    barre(discret("Retour", retour)),
    titre("Le carnet"),
    ...[...jours].map(([quand, parties]) => h("section", {}, h("h2", {}, `Le ${quand}`), h("ul", { class: "joueurs carnet" }, parties.map((p) => h("li", {}, h("span", {},
      h("strong", {}, p.mode === "secret" ? p.mots[0] : p.mots.join(" / ")), " ",
      h("small", {}, `${issue(p)} ${p.menteurs.length > 1 ? "Menteurs" : "Menteur"} : ${enumerer(p.menteurs)}.`))))))),
    etat.carnet.length === PARTIES_GARDEES && h("p", { class: "note" }, `Le carnet garde les ${PARTIES_GARDEES} dernières parties.`),
  ];
}

/** Un joueur : ses chiffres, et de quoi corriger son prénom ou réunir deux fiches. */
function fiche({ prenom }) {
  const j = etat.palmares.joueurs.find((k) => moteur.memeNom(k.nom, prenom));
  if (!j) return palmares();
  const champ = h("input", { id: "prenom", value: j.nom, maxlength: "16", "aria-label": "Prénom", autocomplete: "off", autocapitalize: "words", enterkeyhint: "done" });
  const alerte = h("p", { class: "alerte", role: "status" });
  const valider = h("button", { class: "second" }, "Corriger");
  const assis = (n) => etat.joueurs.some((k) => moteur.memeNom(k.nom, n));
  let accord = null; // prénom pour lequel on a confirmé la réunion
  const corriger = (e) => {
    e.preventDefault();
    const nouveau = champ.value.trim().replace(/\s+/g, " ");
    if (!nouveau || nouveau === j.nom) return champ.focus();
    const autre = etat.palmares.joueurs.find((k) => k !== j && moteur.memeNom(k.nom, nouveau));
    if ((autre || !moteur.memeNom(nouveau, j.nom)) && assis(j.nom) && assis(nouveau)) {
      alerte.textContent = `${j.nom} et ${nouveau} sont tous les deux à table.`;
      return;
    }
    if (autre && accord !== nouveau) {
      accord = nouveau;
      alerte.textContent = `${autre.nom} a déjà une fiche (${carriere(autre)}). Les réunir ne se défait pas.`;
      valider.textContent = "Réunir";
      valider.className = "danger";
      return;
    }
    const changer = (n) => (moteur.memeNom(n, j.nom) ? nouveau : n);
    etat.joueurs.forEach((k) => { k.nom = changer(k.nom); });
    etat.partie?.joueurs.forEach((k) => { k.nom = changer(k.nom); });
    etat.tables.forEach((t) => {
      t.joueurs = t.joueurs.map(changer).filter((n, i, tous) => tous.findIndex((m) => moteur.memeNom(m, n)) === i);
    });
    etat.palmares = moteur.renommer(etat.palmares, j.nom, nouveau);
    renommerCeSoir(j.nom, nouveau);
    renommerAuCarnet(j.nom, nouveau);
    aller("fiche", { prenom: nouveau, de: ecran.de, puis: ecran.puis });
  };
  champ.addEventListener("input", () => {
    if (!accord) return;
    accord = null;
    alerte.textContent = "";
    valider.textContent = "Corriger";
    valider.className = "second";
  });
  const part = j.parties ? Math.round((100 * j.gagnees) / j.parties) : 0;
  return [
    barre(discret("Retour", retour)),
    h("h1", { tabindex: "-1" }, grandMot(j.nom, "nom")),
    h("dl", { class: "chiffres" },
      [[j.parties, j.parties > 1 ? "parties" : "partie"], [j.points, j.points > 1 ? "points" : "point"], [`${part} %`, "de parties gagnées"]]
        .map(([n, quoi]) => h("div", {}, h("dt", {}, quoi), h("dd", {}, typeof n === "number" ? nombre.format(n) : n)))),
    h("p", {}, j.mytho
      ? `Sans le bon mot ${pluriel(j.mytho, "fois", "fois")} : ${pluriel(j.reussites, "victoire")}, ${pluriel(j.demasque, "élimination")}.`
      : "Toujours citoyen jusqu'ici."),
    h("section", {},
      h("h2", {}, "Corriger le prénom"),
      h("p", { class: "note" }, "Deux fiches pour la même personne ? Écris ici le prénom de l'autre, elles n'en feront plus qu'une."),
      h("form", { class: "ajout", onsubmit: corriger }, champ, valider),
      alerte),
    h("div", { class: "groupe" }, effacement("Oublier ce joueur", "Et ses scores", () => {
      oublierJoueur(j);
      retour();
    }, { id: "oublier" })),
  ];
}

/* ---------- Partie d'essai ---------- */

const ESSAI = { mot: "Manchot", imposteur: "Chloé", indices: [["Bruno", "Empereur"], ["Chloé", "Il vole un peu"], ["David", "Pôle Sud"]] };

/** Une manche contre trois joueurs inventés, pour apprendre en faisant. */
function decouvrir({ etape = 0, accuse }) {
  if (etape === 2) { etat.guide = true; enregistrer(etat); }
  const suite = (texte, details) => principal(texte, () => aller("decouvrir", details));
  const haut = barre(discret("Arrêter", () => aller("accueil")), h("span", {}, `Essai, ${etape + 1} sur 3`));
  if (etape === 0) {
    const place = h("div", { class: "place" });
    const { fenetre, pave } = voirMot({ mot: ESSAI.mot }, () => {
      if (place.firstChild) return;
      place.append(suite("C'est retenu", { etape: 1 }));
      racine.classList.add("lu");
    });
    return [
      haut,
      h("p", { class: "passe" }, "Regarde ton mot"),
      h("h1", { tabindex: "-1" }, grandMot("En secret", "nom")),
      fenetre,
      h("div", { class: "pied" }, pave, place),
    ];
  }
  const indices = h("ul", { class: "indices" }, ESSAI.indices.map(([nom, indice]) => h("li", {}, h("strong", {}, nom), h("span", {}, `« ${indice} »`))));
  if (etape === 1) {
    const valider = principal("Désigne quelqu'un", () => aller("decouvrir", { etape: 2, accuse: choisi }), { disabled: true });
    let choisi = null;
    return [
      haut,
      titre("Qui ment ?"),
      h("p", {}, "Tu as « Manchot ». Chacun donne un indice sur son mot, sans le dire. L'un des trois a un mot voisin, et ne le sait pas."),
      indices,
      candidats(ESSAI.indices.map(([nom]) => ({ nom })), "Ton accusé", ({ nom }) => {
        choisi = nom;
        valider.disabled = false;
        valider.textContent = `Accuser ${nom}`;
      }),
      h("div", { class: "pied" }, valider),
    ];
  }
  const juste = accuse === ESSAI.imposteur;
  return [
    haut,
    titre(juste ? "Bien vu" : "C'était Chloé"),
    h("p", {}, `${juste ? "" : `${accuse} avait « Manchot », comme toi. `}Chloé avait « Pingouin ». Un pingouin vole, un manchot jamais : son indice l'a trahie.`),
    rangee(["imposteur"]),
    h("section", {},
      h("p", {}, "En vrai, personne ne sait s'il est l'imposteur. Si aucun indice ne ressemble au tien, c'est peut-être toi : fais comme si de rien n'était.")),
    h("div", { class: "pied" },
      principal("Jouer pour de vrai", () => aller("preparation")),
      discret("Lire toutes les règles", () => aller("regles"))),
  ];
}

/* ---------- Mes mots ---------- */

let messageMots = "";

/** Ajoute les paires qu'on n'a pas encore et rend leur nombre. */
function ajouterMots(paires) {
  const deja = new Set(etat.mesMots.map(moteur.clePaire));
  const neuves = paires.filter((p) => !deja.has(moteur.clePaire(p)));
  etat.mesMots.unshift(...neuves);
  if (neuves.length && !etat.categories.includes(MES_MOTS)) etat.categories.push(MES_MOTS);
  return neuves.length;
}
function retirerMots(paire) {
  etat.mesMots = etat.mesMots.filter((p) => moteur.clePaire(p) !== moteur.clePaire(paire));
  if (!etat.mesMots.length) etat.categories = etat.categories.filter((c) => c !== MES_MOTS);
}
const bilanAjout = (n) => (n ? `${pluriel(n, "paire ajoutée", "paires ajoutées")}.` : "Tu avais déjà tous ces mots.");

function envoyerMots() {
  const lien = `https://${ADRESSE}/${coder(etat.mesMots)}`;
  const texte = `Mes mots pour Mytho (${pluriel(etat.mesMots.length, "paire")}) : ${lien}`;
  return envoyer("Envoyer mes mots", texte, "Copier le lien de mes mots", "Lien copié, colle-le dans un message");
}

function mesMots() {
  const a = h("input", { id: "mot-a", maxlength: "26", placeholder: "Mot", "aria-label": "Mot", autocomplete: "off" });
  const b = h("input", { id: "mot-b", maxlength: "26", placeholder: "Mot voisin", "aria-label": "Mot voisin", autocomplete: "off" });
  const valider = h("button", { class: "principal" }, "Ajouter la paire");
  let corrigee = null; // la paire de la liste qu'on modifie
  const corriger = (p) => {
    corrigee = p;
    [a.value, b.value] = p;
    valider.textContent = "Corriger la paire";
    bloc.textContent = "";
    scrollTo(0, 0);
    a.focus();
  };
  const ajouter = (e) => {
    e.preventDefault();
    const paire = nettoyer([a.value, b.value]);
    if (!a.value.trim() || !b.value.trim()) messageMots = "Il faut deux mots.";
    else if (!paire) messageMots = "Ces deux mots se ressemblent trop.";
    else if (etat.mesMots.some((p) => p !== corrigee && moteur.clePaire(p) === moteur.clePaire(paire))) messageMots = "Cette paire est déjà là.";
    else {
      if (corrigee) etat.mesMots[etat.mesMots.indexOf(corrigee)] = paire; else ajouterMots([paire]);
      messageMots = "";
      rafraichir();
      document.getElementById("mot-a").focus();
      return;
    }
    bloc.textContent = messageMots;
  };
  const bloc = h("p", { class: "alerte", role: "status" }, messageMots);
  const liste = h("textarea", { id: "liste", rows: "3", "aria-label": "Mots à ajouter", autocomplete: "off" });
  const retourColle = h("p", { class: "alerte", role: "status" });
  const coller = (e) => {
    e.preventDefault();
    if (!liste.value.trim()) return liste.focus();
    const paires = lirePaires(liste.value);
    const dire = paires.length ? bilanAjout(ajouterMots(paires)) : "Aucune paire trouvée. Il en faut une par ligne, avec une barre entre les deux mots.";
    if (!paires.length) { retourColle.textContent = dire; return; }
    rafraichir();
    racine.querySelector(".inconnu .alerte").textContent = dire;
  };
  return [
    barre(discret("Retour", retour)),
    titre("Mes mots"),
    h("p", {}, "Vos lieux, vos amis, vos blagues : ajoutez des paires qui se ressemblent sans se confondre. Elles forment une catégorie à part."),
    h("form", { class: "paire", onsubmit: ajouter }, a, b, valider),
    bloc,
    h("ul", { class: "joueurs" }, etat.mesMots.map((p) => h("li", {},
      h("span", {}, bouton(p.join(" / "), () => corriger(p), { class: "lien" })),
      bouton("×", () => {
        retirerMots(p);
        rafraichir();
      }, { class: "rond", "aria-label": `Retirer ${p.join(" et ")}` })))),
    h("section", { class: "inconnu" },
      h("h2", {}, "Échanger des mots"),
      etat.mesMots.length > 0 && envoyerMots(),
      h("p", { class: "note" }, "Colle ici le message d'un ami, ou ta propre liste : une paire par ligne, « Chat | Chien »."),
      h("form", { class: "coller", onsubmit: coller }, liste, h("button", { class: "second" }, "Ajouter ces mots")),
      retourColle),
  ];
}

/** Ouvert par un lien ou un message : on dit combien, pas lesquels, pour ne pas gâcher la partie. */
function recevoir({ paires, message }) {
  return [
    barre(discret("Retour", retour)),
    titre("Des mots pour toi"),
    h("p", {}, paires.length
      ? `Ce ${message ? "message" : "lien"} contient ${pluriel(paires.length, "paire")} de mots. On ne te les montre pas, pour garder la surprise.`
      : message ? "Mytho n'a trouvé aucun mot dans ce message. Il en faut deux par ligne, avec une barre entre eux : « Chat | Chien »."
        : "Ce lien est abîmé ou incomplet. Demande à ton ami de le renvoyer."),
    paires.length > 0 && principal("Ajouter à mes mots", () => {
      const n = ajouterMots(paires);
      enregistrer(etat);
      racine.querySelector("p").textContent = bilanAjout(n);
      racine.querySelector(".principal").remove();
      racine.append(principal("Nouvelle partie", () => aller("preparation")));
    }),
  ];
}

function lireAdresse() {
  if (!location.hash.startsWith("#mots=")) return false;
  const paires = lirePaires(location.hash);
  history.replaceState(history.state, "", location.pathname);
  ecran = { nom: "recevoir", paires };
  return true;
}

/** L'écran qui convient au message partagé vers l'application Android, ou null s'il n'y en a pas. */
function lireMessage() {
  const texte = window.MythoAndroid?.recu?.();
  if (!texte) return null;
  return lireSauvegarde(texte) ? { nom: "sauvegarde", de: "reglages", recue: texte } : { nom: "recevoir", paires: lirePaires(texte), message: true };
}
/** L'application est déjà ouverte : elle prévient qu'un message attend. La partie en cours reste à reprendre. */
window.mythoRecu = () => {
  const suite = lireMessage();
  if (suite) aller(suite.nom, suite);
};

/* ---------- Installer et partager ---------- */

/** Quel téléphone, et le jeu est-il ouvert dans le navigateur intégré d'une autre application ? */
function appareil() {
  const ua = navigator.userAgent;
  const iphone = /iPhone|iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua);
  return { iphone, android, integre: (android && /; wv\)/.test(ua)) || (iphone && !/Safari\//.test(ua)) };
}

/** Confie un texte à une autre application : par l'enveloppe Android, ou par le navigateur s'il sait le faire. */
function partageur() {
  if (window.MythoAndroid?.partager) return (texte) => window.MythoAndroid.partager(texte);
  return navigator.share && ((texte) => navigator.share({ text: texte }).catch(() => { /* annulé */ }));
}

/** Le bouton qui envoie, ou à défaut celui qui copie. */
const envoyer = (libelle, texte, libelleCopie, fait, classe = "second") => (partageur()
  ? bouton(libelle, () => partageur()(texte), { class: classe })
  : copier(libelleCopie, texte, fait));

function copier(libelle, texte, fait) {
  const b = bouton(libelle, async () => {
    try {
      await navigator.clipboard.writeText(texte);
      b.textContent = fait;
    } catch { // presse-papiers refusé : on montre le texte, déjà sélectionné
      const champ = h("textarea", { rows: "3", readonly: "", "aria-label": libelle }, texte);
      b.replaceWith(champ);
      champ.select();
    }
  }, { class: "second" });
  return b;
}
const copierAdresse = () => copier("Copier l'adresse", `https://${ADRESSE}/`, "Adresse copiée");

const etapes = (...textes) => h("ol", { class: "etapes" }, textes.map((t) => h("li", {}, h("span", {}, t))));

function installer() {
  const { iphone, android, integre } = appareil();
  const sections = [];
  if (integre)
    sections.push(h("section", {},
      h("h2", {}, `Ouvre d'abord ${iphone ? "Safari" : "Chrome"}`),
      h("p", {}, "Cette page est affichée par une autre application, qui ne sait ni installer ni télécharger."),
      android && h("a", { class: "bouton principal", href: `intent://${ADRESSE}/#Intent;scheme=https;package=com.android.chrome;end` }, "Ouvrir dans Chrome"),
      copierAdresse()));
  else if (invitation)
    sections.push(h("section", {},
      h("p", {}, "Mytho rejoint tes applications et marche sans connexion. Rien d'autre à télécharger."),
      principal("Installer Mytho", async () => {
        const i = invitation;
        invitation = null;
        await i.prompt();
        await i.userChoice;
        aller("accueil");
      })));
  else if (iphone)
    sections.push(h("section", {},
      h("p", {}, "Mytho rejoint tes applications et marche sans connexion."),
      etapes("Dans Safari, touche le bouton Partager, le carré avec une flèche.", "Choisis « Sur l'écran d'accueil ».", "Touche « Ajouter ».")));
  else if (android)
    sections.push(h("section", {},
      h("p", {}, "Mytho rejoint tes applications et marche sans connexion. Rien d'autre à télécharger."),
      etapes("Dans Chrome, touche les trois points en haut à droite.", "Choisis « Ajouter à l'écran d'accueil ».", "Touche « Installer ».")));
  else
    sections.push(h("section", {}, h("p", {}, "Vise ce code avec l'appareil photo de ton téléphone."), codeQR(), h("p", { class: "note centre" }, ADRESSE)));
  if (android && !integre)
    sections.push(h("section", {},
      h("h2", {}, "Avec un fichier APK"),
      h("p", {}, "Le même jeu, si tu préfères un fichier."),
      etapes("Télécharge le fichier. Chrome met en garde contre tous les fichiers APK : c'est à toi de confirmer.", "S'il reste bloqué à la fin, annule-le, puis copie l'adresse de cette page dans ton navigateur, ouvert à part.", "Ouvre-le, et autorise Chrome à installer des applications si Android le demande.",
        "Sur un Samsung récent, le « Bloqueur automatique » refuse les fichiers APK. Préfère alors la première méthode."),
      h("a", { class: "bouton second", href: APK }, "Télécharger Mytho.apk")));
  return [barre(discret("Retour", retour)), titre("Installer"), ...sections];
}

function partager() {
  return [
    barre(discret("Retour", retour)),
    titre("Partager"),
    h("p", {}, "Un appareil photo suffit pour ouvrir le jeu. Rien à installer pour essayer."),
    codeQR(),
    h("p", { class: "note centre" }, ADRESSE),
    partageur() && principal("Envoyer le lien", () => partageur()(`Mytho, le jeu de l'imposteur : https://${ADRESSE}/`)),
    copierAdresse(),
  ];
}

/* ---------- Réglages ---------- */

const nombre = new Intl.NumberFormat("fr-FR");

const bascule = (cle, nom, aide) =>
  h("label", { class: "bascule" },
    h("input", { type: "checkbox", id: `regler-${cle}`, checked: etat[cle], onchange: (e) => { etat[cle] = e.target.checked; if (cle === "majAuto") window.MythoAndroid?.miseAJourSeule?.(etat.majAuto); rafraichir(); } }),
    h("span", {}, h("strong", {}, nom), aide && h("small", {}, aide)));

/** Une ligne qui mène ailleurs, avec ce qu'on y trouvera. */
const ligne = (nom, valeur, action, props = {}) =>
  h("button", { type: "button", class: "ligne", onclick: action, ...props }, h("strong", {}, nom), h("span", {}, valeur));

function motsEnJeu() {
  const total = CATEGORIES.reduce((s, c) => s + c.paires.length, 0) + etat.mesMots.length;
  const toutesLesCles = new Set([...CATEGORIES.flatMap((c) => c.paires), ...etat.mesMots].map(moteur.clePaire));
  const jouees = etat.vues.filter((v) => toutesLesCles.has(v)).length;
  return h("section", {},
    h("h2", {}, "Les mots"),
    h("dl", { class: "chiffres" },
      h("div", {}, h("dt", {}, "mots"), h("dd", {}, nombre.format(total * 2))),
      h("div", {}, h("dt", {}, "paires"), h("dd", {}, nombre.format(total))),
      h("div", {}, h("dt", {}, jouees > 1 ? "déjà jouées" : "déjà jouée"), h("dd", {}, nombre.format(jouees)))),
    h("div", { class: "groupe" },
      categories(),
      ligne("Mes mots", etat.mesMots.length ? pluriel(etat.mesMots.length, "paire") : "Aucun", () => aller("mesMots", { de: "reglages" })),
      jouees > 0 && ligne("Remettre tous les mots en jeu", "", () => { etat.vues = []; rafraichir(); }),
      ligne("Toutes les paires", "Trier les faibles", () => aller("paires", { de: "reglages" })),
      etat.ecartees.length > 0 && ligne("Mots écartés", pluriel(etat.ecartees.length, "paire"), () => aller("ecartes", { de: "reglages" }))));
}

const clesDuJeu = new Set(CATEGORIES.flatMap((c) => c.paires.map(moteur.clePaire)));
const nomDeCle = (cle) => cle.split("|").join(" / ");

/** Remet une paire en jeu, et retire celle qu'on avait proposée à sa place. */
function reprendre(cle) {
  etat.ecartees = etat.ecartees.filter((c) => c !== cle);
  const proposee = etat.remplacements[cle];
  delete etat.remplacements[cle];
  if (proposee) retirerMots(proposee);
}

const envoyerEcartes = (classe) => envoyer(`Envoyer ${etat.ecartees.length > 1 ? `les ${etat.ecartees.length} paires écartées` : "la paire écartée"}`,
  `Paires à revoir dans Mytho :\n${etat.ecartees.map((c) => nomDeCle(c) + (etat.remplacements[c] ? `, plutôt ${etat.remplacements[c].join(" / ")}` : "")).join("\n")}`,
  "Copier la liste", "Liste copiée", classe);

/** Trop facile : en « Mots proches », les citoyens ont gagné dès le premier vote. */
const facile = (partie) => partie.mode === "proches" && partie.gagnants === "citoyens" && partie.manches === 1;

/** Ce que les parties ont dit d'une paire : { jouee, facile, texte }. */
function vecu(cle) {
  const parties = etat.carnet.filter((p) => moteur.clePaire(p.mots) === cle);
  const n = parties.length, vite = parties.filter(facile).length;
  return {
    jouee: n > 0 || etat.vues.includes(cle),
    facile: vite > 0,
    texte: vite ? `Trouvée au premier vote${n > 1 ? `, ${vite} fois sur ${n}` : ""}` : n > 1 ? `Jouée ${n} fois` : n || etat.vues.includes(cle) ? "Déjà jouée" : "",
  };
}

/** Une ligne de la liste des paires. Tout s'y passe sur place : écarter, reprendre, proposer mieux. */
function lignePaire(mots, change) {
  const cle = moteur.clePaire(mots), nom = mots.join(" / "), passe = vecu(cle);
  const mieux = h("div", { class: "mieux" });
  const action = discret("", () => {
    if (etat.ecartees.includes(cle)) reprendre(cle); else etat.ecartees = [...etat.ecartees, cle];
    montrer();
  });
  const el = h("li", {}, h("span", {}, h("span", { class: "nom" }, nom), passe.texte && h("small", {}, passe.texte)), action, mieux);
  const proposer = () => {
    const [a, b] = mots.map((m, i) => h("input", { value: m, maxlength: "26", autocomplete: "off", "aria-label": i ? "Mot voisin" : "Mot" }));
    const alerte = h("p", { class: "alerte", role: "status" });
    const valider = (e) => {
      e.preventDefault();
      const paire = nettoyer([a.value, b.value]);
      if (!paire) alerte.textContent = "Il faut deux mots différents.";
      else if (clesDuJeu.has(moteur.clePaire(paire)) || !ajouterMots([paire])) alerte.textContent = "Cette paire existe déjà.";
      else { etat.remplacements[cle] = paire; montrer(); }
    };
    mieux.replaceChildren(h("form", { class: "paire", onsubmit: valider }, a, b, h("button", { class: "second" }, "Remplacer")), alerte);
    b.focus();
    b.select();
  };
  const montrer = (premier) => {
    const ecartee = etat.ecartees.includes(cle), proposee = etat.remplacements[cle];
    el.classList.toggle("ecartee", ecartee);
    action.textContent = ecartee ? "Reprendre" : "Écarter";
    action.setAttribute("aria-label", `${action.textContent} ${nom}`);
    mieux.replaceChildren(...(!ecartee ? [] : proposee ? [h("p", {}, `Remplacée par ${proposee.join(" / ")}`)]
      : [discret("Une meilleure idée ?", proposer, { "aria-label": `Une meilleure idée\u00a0? ${nom}` })]));
    if (premier === true) return;
    enregistrer(etat);
    change();
  };
  montrer(true);
  return { el, ...passe, cherche: mots.map(moteur.normaliser) };
}

/** Tous les mots du jeu, pour repérer les paires faibles et les écarter. Seule la ligne touchée change : la liste reste où elle est. */
function paires() {
  const pied = h("div", { class: "pied" });
  const montrerPied = () => {
    pied.hidden = !etat.ecartees.length;
    pied.replaceChildren(...(etat.ecartees.length ? [envoyerEcartes("principal")] : []));
  };
  const rayons = CATEGORIES.map((c) => {
    const rangs = c.paires.map((p) => lignePaire(p, montrerPied));
    const compte = h("span", {}, String(rangs.length));
    const el = h("details", {}, h("summary", {}, h("strong", {}, c.nom), compte), h("div", { class: "dedans" }, h("ul", { class: "joueurs" }, rangs.map((r) => r.el))));
    return { el, rangs, compte };
  });
  let tri = "toutes";
  const TRIS = { toutes: () => true, jouees: (r) => r.jouee, faciles: (r) => r.facile };
  const rien = h("p", { role: "status" });
  const filtrer = () => {
    const mot = moteur.normaliser(champ.value);
    let total = 0;
    for (const { el, rangs, compte } of rayons) {
      let n = 0;
      for (const r of rangs) { r.el.hidden = !TRIS[tri](r) || !r.cherche.some((m) => m.includes(mot)); n += !r.el.hidden; }
      compte.textContent = String(n);
      el.hidden = !n;
      el.open = Boolean(mot || tri !== "toutes") && n > 0;
      total += n;
    }
    rien.textContent = !total ? (mot ? "Aucune paire avec ce mot." : "Aucune paire pour l'instant.")
      : tri === "faciles" ? "L'imposteur est tombé au premier vote. Une seule fois, c'est peut-être un hasard." : "";
  };
  const champ = h("input", { id: "chercher-mot", type: "search", placeholder: "Chercher un mot", "aria-label": "Chercher un mot", autocomplete: "off", enterkeyhint: "search", oninput: filtrer,
    onkeydown: (e) => e.key === "Enter" && e.target.blur() });
  montrerPied();
  return [
    barre(discret("Retour", retour)),
    titre("Toutes les paires"),
    h("p", {}, "Une bonne paire : les premiers indices d'un mot vont aussi à l'autre. Écarte celles qui se trahissent, elles ne seront plus proposées."),
    h("p", { class: "note" }, "Lire les mots gâche un peu la surprise : mieux vaut que ce soit toujours la même personne."),
    champ,
    rayons.some((r) => r.rangs.some((x) => x.jouee)) && h("div", { class: "segments", role: "radiogroup", "aria-label": "Paires à montrer" },
      [["toutes", "Toutes"], ["jouees", "Jouées"], ["faciles", "Trop faciles"]].map(([v, nom]) => h("label", {},
        h("input", { type: "radio", name: "tri", id: `tri-${v}`, checked: v === tri, onchange: () => { tri = v; filtrer(); } }),
        h("span", {}, h("strong", {}, nom))))),
    rien,
    h("div", { class: "groupe" }, rayons.map((r) => r.el)),
    pied,
  ];
}

function ecartes() {
  return [
    barre(discret("Retour", retour)),
    titre("Mots écartés"),
    h("p", {}, etat.ecartees.length ? "Ces mots ne sont plus jamais proposés ensemble." : "Tous les mots sont en jeu."),
    h("ul", { class: "joueurs" }, etat.ecartees.map((cle) => h("li", {},
      h("span", {}, nomDeCle(cle), etat.remplacements[cle] && h("small", {}, `Remplacée par ${etat.remplacements[cle].join(" / ")}`)),
      discret("Reprendre", () => { reprendre(cle); rafraichir(); }, { "aria-label": `Reprendre ${nomDeCle(cle)}` })))),
    etat.ecartees.length > 0 && envoyerEcartes("second"),
  ];
}

/* ---------- Sauvegarde ---------- */

function sauvegarde({ recue }) {
  const texte = `Ma sauvegarde Mytho du ${new Date().toLocaleDateString("fr-FR")}, à coller dans Réglages > Sauvegarde :\n${coderSauvegarde(etat)}`;
  const champ = h("textarea", { id: "sauvegarde", rows: "3", value: recue ?? "", "aria-label": "Message de sauvegarde", autocomplete: "off" });
  const suite = h("div", { class: "coller", role: "status" });
  const lire = () => {
    if (!champ.value.trim()) return champ.focus();
    const brut = lireSauvegarde(champ.value);
    if (!brut) return suite.replaceChildren(h("p", {}, "Pas de sauvegarde entière dans ce message. Copie-le en entier, jusqu'au dernier caractère."));
    const lu = relire(brut);
    const n = lu.palmares.citoyens + lu.palmares.imposteurs + lu.palmares.blanc;
    suite.replaceChildren(
      h("p", {}, `Elle contient ${pluriel(lu.palmares.joueurs.length, "joueur")}, ${pluriel(n, "partie")} et ${pluriel(lu.mesMots.length, "paire ajoutée", "paires ajoutées")}. Elle remplace tout ce qui est sur ce téléphone.`),
      bouton("Remplacer par la sauvegarde", () => {
        const { vues, carnet: parties, nouveautes: vu } = etat;
        Object.assign(etat, lu, { vues, carnet: parties, nouveautes: vu });
        retrait = null;
        aller("accueil");
      }, { class: "danger" }));
  };
  if (recue) lire();
  const emporter = h("section", {},
    h("h2", {}, "Emporter"),
    h("p", {}, "Joueurs, scores, mots ajoutés et réglages tiennent dans un message. Envoie-le-toi, ou garde-le dans tes notes."),
    envoyer("Envoyer ma sauvegarde", texte, "Copier ma sauvegarde", "Copiée, colle-la dans un message"));
  const retrouver = h("section", {},
    h("h2", {}, "Retrouver"),
    h("p", {}, recue ? "Voici celle qu'on vient de t'envoyer." : "Colle ici le message, sur ce téléphone ou sur un autre."),
    h("form", { class: "coller", onsubmit: (e) => { e.preventDefault(); lire(); } }, champ, h("button", { class: "second" }, "Lire la sauvegarde")),
    suite);
  return [barre(discret("Retour", retour)), titre("Sauvegarde"), ...(recue ? [retrouver, emporter] : [emporter, retrouver])];
}

/* Mise à jour. Installé depuis le navigateur, le jeu se met à jour seul et le bouton ne fait qu'avancer l'heure.
   L'application Android, elle, va voir sur GitHub : quand on appuie, et à l'ouverture si le réglage le permet. */
let maj = { etat: "repos" };
let chercheLe = 0; // dernière recherche faite sans qu'on la demande
let sansBruit = false; // recherche faite à l'ouverture : on ne parle que s'il y a du nouveau
window.mythoMaj = (reponse) => {
  if (reponse.etat === "echec") chercheLe = 0; // on réessaie au prochain retour dans le jeu
  const taire = sansBruit && ["ajour", "echec"].includes(reponse.etat);
  sansBruit = false;
  if (taire) return;
  maj = { version: maj.version, ...reponse };
  if (["accueil", "reglages"].includes(ecran.nom)) rafraichir();
};

/** À chaque ouverture, et quand on revient dans le jeu resté ouvert, avec cinq minutes de répit entre deux recherches. */
function chercherALOuverture() {
  if (!DANS_ANDROID || !etat.majAuto || sansBruit || !["repos", "ajour", "echec"].includes(maj.etat)) return;
  if (Math.abs(Date.now() - chercheLe) < 5 * 60_000) return;
  chercheLe = Date.now();
  sansBruit = true;
  window.MythoAndroid.chercherMiseAJour();
}

async function chercherMiseAJour() {
  sansBruit = false;
  window.mythoMaj({ etat: "cherche" });
  if (DANS_ANDROID) return window.MythoAndroid.chercherMiseAJour();
  if (versionPrete) return location.reload();
  try {
    if (!navigator.onLine) throw new Error("hors connexion");
    const sw = await navigator.serviceWorker.getRegistration();
    await sw.update();
    window.mythoMaj({ etat: sw.installing || sw.waiting ? "telecharge" : "ajour" });
  } catch {
    window.mythoMaj({ etat: "echec", raison: "Impossible de vérifier. Es-tu connecté à Internet ?" });
  }
}

/** `bref` : sur l'accueil, une ligne au-dessus des boutons. */
function miseAJour(bref) {
  const chercher = (texte = "Chercher une mise à jour") => bouton(texte, chercherMiseAJour, { class: "second", id: "maj" });
  const dire = (texte) => h("p", { role: "status" }, texte);
  return h("div", { class: "maj" }, {
    repos: () => [chercher(), DANS_ANDROID && h("p", { class: "note" }, "Mytho ne se connecte qu'à GitHub, et seulement pour ses nouvelles versions.")],
    cherche: () => [dire("Recherche en cours…")],
    ajour: () => [dire("Mytho est à jour."), chercher("Chercher encore")],
    disponible: () => [dire(bref ? `Version ${maj.version} disponible` : `La version ${maj.version} est disponible.`),
      maj.seul && h("p", { class: "note" }, "Elle s'installera quand tu quitteras le jeu."),
      bouton(bref ? "Installer" : `Installer la version ${maj.version}`, () => { window.mythoMaj({ etat: "telecharge" }); window.MythoAndroid.installerMiseAJour(); }, { id: "maj", class: bref ? "second" : "principal" })],
    telecharge: () => [dire(DANS_ANDROID ? "Téléchargement en cours… Mytho va se fermer : rouvre-le, tout est gardé." : "Téléchargement en cours…")],
    confirme: () => [dire("Android te demande de confirmer, puis Mytho se ferme : rouvre-le, tout est gardé."), !bref && chercher("Chercher encore")],
    echec: () => [dire(maj.raison), chercher("Réessayer")],
  }[maj.etat]());
}

function reglages() {
  const effacer = effacement("Tout effacer", "Joueurs, points, palmarès, mots ajoutés et réglages", () => {
    toutEffacer(etat);
    retrait = null;
    aller("accueil");
  }, { id: "effacer" });
  return [
    barre(discret("Retour", retour)),
    titre("Réglages"),
    h("section", {},
      h("h2", {}, "La partie"),
      versionDuJeu(),
      h("div", { class: "groupe" }, roles(), minuterie(), tours(), modeDeVote(),
        ligne("Palmarès", partiesFinies() ? pluriel(partiesFinies(), "partie") : "Vide", () => aller("palmares", { de: "reglages" })))),
    motsEnJeu(),
    h("section", {},
      h("h2", {}, "Le téléphone"),
      choix("apparence", "Apparence", [["auto", "Auto"], ["clair", "Clair"], ["sombre", "Sombre"]],
        etat.apparence, (v) => { etat.apparence = v; poserFond(); }, "segments"),
      bascule("son", "Son", "Suspense, rôle, victoire et fin du minuteur"),
      "vibrate" in navigator && bascule("vibrations", "Vibrations", "Au mot, au rôle et à la fin du minuteur")),
    h("section", {},
      h("h2", {}, "L'application"),
      h("p", {}, `Version ${VERSION}`),
      miseAJour(),
      DANS_ANDROID && bascule("majAuto", "Se mettre à jour tout seul", "Mytho cherche à l'ouverture et une fois par jour, et s'installe en Wi-Fi quand tu n'y joues pas. Android demande ton accord à la première version."),
      h("div", { class: "groupe" },
        !installe() && ligne("Installer", "", () => aller("installer", { de: "reglages" })),
        ligne("Partager", "Code QR", () => aller("partager", { de: "reglages" })),
        ligne("Sauvegarde", "Vers un autre téléphone", () => aller("sauvegarde", { de: "reglages" })),
        ligne("Quoi de neuf ?", "", () => aller("nouveautes", { de: "reglages" })))),
    h("section", {},
      h("h2", {}, "Repartir de zéro"),
      h("div", { class: "groupe" },
        aDesPoints() && ligne("Remettre les points à zéro", "", remettreAZero),
        effacer)),
  ];
}

/* ---------- Règles ---------- */

function regles() {
  const { citoyen, blanc, imposteur } = moteur.POINTS;
  const total = CATEGORIES.reduce((s, c) => s + c.paires.length, 0);
  const partieDe = (t, ...p) => h("section", {}, h("h2", {}, t), p.map((x) => h("p", {}, x)));
  return [
    barre(discret("Retour", retour)),
    titre("Règles"),
    ecran.de !== "oubli" && bouton("Essayer en une minute", () => aller("decouvrir"), { class: "second" }),
    partieDe("Le principe",
      "Chacun regarde son mot en secret. Presque tout le monde a le même. À vous de trouver qui ne l'a pas, sans dire le vôtre."),
    partieDe("Mots proches",
      "Les imposteurs reçoivent un mot voisin : « pingouin » quand les autres ont « manchot ». Personne ne leur dit qu'ils sont imposteurs, ils le comprennent en écoutant. Sauf si vous choisissez de les avertir, dans les réglages.",
      "M. Blanc, lui, n'a aucun mot, et il le sait."),
    partieDe("Mot secret",
      "Tout le monde a le même mot, sauf l'imposteur, qui n'a rien. On peut lui donner la catégorie pour l'aider."),
    partieDe("Une manche",
      "Chacun son tour donne un indice : un mot, ou une courte phrase. Interdit de dire son mot, de le traduire ou de répéter un indice. Quelqu'un peut noter les indices dans le téléphone : on les relit en votant.",
      "Après un tour, ou deux ou trois selon les réglages, on discute, puis on vote en pointant du doigt. Le plus désigné sort et son rôle est révélé. En cas d'égalité, personne ne sort et on refait un tour.",
      "Dans les réglages, le vote peut être secret : le téléphone passe de main en main, puis il compte les voix.",
      "On peut aussi jouer en un seul vote : si l'éliminé n'avait pas le bon mot, les citoyens gagnent, sinon ils perdent.",
      "Quelqu'un doit partir ? Touchez « Un souci ? » pendant la discussion : son rôle est révélé et la partie continue."),
    partieDe("Rôles spéciaux",
      "Facultatifs, à activer dans les réglages. Celui qui en reçoit un le lit en secret sous son mot, et garde son camp.",
      "Le Juge se montre à la première égalité et choisit qui sort. Le Vengeur, quand il est éliminé, emporte quelqu'un avec lui : le résultat n'est connu qu'après."),
    partieDe("Qui gagne",
      `Les citoyens gagnent quand tous leurs adversaires sont sortis : ${citoyen} points chacun, même éliminés.`,
      `Les imposteurs gagnent s'il ne reste qu'un citoyen. Ceux qui sont encore en jeu marquent ${imposteur} points, ou ${blanc} s'ils n'avaient pas de mot.`,
      `Un joueur sans mot qui se fait éliminer peut encore deviner celui des citoyens. S'il le trouve, il gagne seul et marque ${blanc} points.`),
    partieDe("Pourquoi Mytho",
      "Un mytho, c'est quelqu'un qui invente. En grec, mythos veut dire la parole, puis le récit : celui qu'on croit, ou pas.",
      "Les personnages sont des idoles des Cyclades. La rose vient d'une fable de Phèdre : Prométhée modèle la statue de la Vérité, son apprenti Dolos, la Ruse, en fait une copie parfaite, mais l'argile lui manque pour les pieds. Le mensonge ressemble à la vérité, et il ne tient pas debout."),
    h("p", { class: "note" }, `Version ${VERSION}, ${total} paires de mots. Vos prénoms et vos mots restent dans votre téléphone : ni compte, ni publicité, ni statistiques. Logiciel libre, `,
      h("a", { href: SOURCES, target: "_blank", rel: "noopener" }, "code source sur GitHub"), "."),
  ];
}

/* ---------- Départ ---------- */

// La police sert à mesurer les mots : on l'attend, sans jamais bloquer le jeu si elle manque
await document.fonts.load("800 100px Bricolage").catch(() => {});
if (nouveauVenu()) etat.nouveautes = NOUVEAUTES.version; // pour lui, tout est neuf
// Une paire remplacée par une nouvelle version n'a plus à être écartée
etat.ecartees = etat.ecartees.filter((c) => clesDuJeu.has(c) || etat.mesMots.some((p) => moteur.clePaire(p) === c));
for (const c of Object.keys(etat.remplacements)) if (!etat.ecartees.includes(c)) delete etat.remplacements[c];
const message = lireMessage();
if (message) ecran = message; else lireAdresse();
poserFond();
dessiner({ nouveau: true });
if (ecran.nom !== "accueil") history.pushState({ jeu: true }, "");
chercherALOuverture();
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") chercherALOuverture(); });
addEventListener("hashchange", () => { if (lireAdresse()) aller("recevoir", { paires: ecran.paires }); });

if (!DANS_ANDROID && "serviceWorker" in navigator) {
  // Une nouvelle version remplace l'ancienne à l'accueil, jamais au milieu d'une partie
  const dejaVenu = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!dejaVenu) return;
    versionPrete = true;
    if (["accueil", "reglages"].includes(ecran.nom)) location.reload();
  });
  navigator.serviceWorker.register("sw.js").then((sw) => {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") sw.update().catch(() => { /* hors connexion */ });
    });
  }).catch(() => { /* le jeu marche aussi sans */ });
}
