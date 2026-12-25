import * as moteur from "./moteur.js";
import { CATEGORIES, MES_MOTS, nomCategorie } from "./mots.js";
import { charger, enregistrer } from "./memoire.js";
import { rangee } from "./dessins.js";

export const VERSION = "1.0.0";
const SOURCES = "https://github.com/Oceryon/Dolos";
/** L'application Android sert les mêmes fichiers depuis cette adresse réservée, sans réseau. */
const DANS_ANDROID = location.hostname === "appassets.androidplatform.net";

const etat = charger();
const racine = document.getElementById("jeu");
let ecran = { nom: "accueil" };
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

const titre = (texte, classe) => h("h1", { tabindex: "-1", class: classe }, texte);
const bouton = (texte, action, props = {}) =>
  h("button", { type: "button", onclick: action, ...props }, texte);
const principal = (texte, action, props = {}) => bouton(texte, action, { class: "principal", ...props });
const discret = (texte, action, props = {}) => bouton(texte, action, { class: "discret", ...props });
const pluriel = (n, un, plusieurs = un + "s") => `${n} ${n > 1 ? plusieurs : un}`;

/** « de Paul », « d'Alice » */
const de = (nom) => (/^[aeiouyhàâéèêëîïôöùûü]/i.test(nom) ? "d'" : "de ") + nom;

/** Un grand mot remplit la largeur sans jamais être coupé : on mesure son plus long morceau. */
const mesure = document.createElement("canvas").getContext("2d");
function grandMot(texte, classe) {
  mesure.font = "800 100px Bricolage, system-ui, sans-serif";
  const largeur = Math.max(...texte.split(" ").map((m) => mesure.measureText(m).width)) / 100;
  return h("span", { class: classe, style: `--largeur:${(largeur * 1.02).toFixed(3)}` }, texte);
}

const ECRANS = {
  accueil, preparation, distribution, discussion, oubli, vote, revelation, fin, regles, mesMots,
};
const EN_JEU = ["distribution", "discussion", "vote", "revelation", "fin"];
/** Couleur du fond : bleu quand un secret circule ou que les citoyens l'emportent, rose pour l'imposteur. */
function ton() {
  const p = etat.partie;
  if (["accueil", "distribution"].includes(ecran.nom) || (ecran.nom === "oubli" && ecran.joueur !== undefined)) return "bleu";
  if (ecran.nom === "fin") return p.gagnants === "citoyens" ? "bleu" : "rose";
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
function poserFond() {
  const t = ton();
  document.documentElement.dataset.ton = t;
  document.querySelector('meta[name="theme-color"]').content =
    { bleu: "#1d43dc", rose: "#d81b72", clair: sombre.matches ? "#0b1238" : "#f3f6fe" }[t];
  // Couleur des icônes du système, en haut puis en bas : l'accueil finit sur un mur blanc
  const fonce = t !== "clair" || sombre.matches;
  window.DolosAndroid?.fond(fonce, fonce && ecran.nom !== "accueil");
}
sombre.addEventListener("change", poserFond);

function aller(nom, details = {}) {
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
  aller(ecran.nom === "vote" || ecran.nom === "oubli" ? "discussion" : "accueil");
  return true;
}
window.dolosRetour = retour;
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

const vibrer = (motif) => { try { navigator.vibrate?.(motif); } catch { /* absent sur iPhone */ } };

let audio = null;
function preparerSon() {
  try { audio ??= new AudioContext(); audio.resume(); } catch { audio = null; }
}
function sonner() {
  if (!audio) return;
  [0, 0.25, 0.5].forEach((t, i) => {
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = [660, 660, 440][i];
    g.gain.setValueAtTime(0.25, audio.currentTime + t);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + t + 0.22);
    o.connect(g).connect(audio.destination);
    o.start(audio.currentTime + t);
    o.stop(audio.currentTime + t + 0.24);
  });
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
  if (ecran.nom === "accueil") rafraichir();
});

function installation() {
  if (DANS_ANDROID || matchMedia("(display-mode: standalone)").matches || navigator.standalone) return null;
  if (invitation)
    return discret("Installer l'application", async () => {
      await invitation.prompt();
      invitation = null;
      rafraichir();
    });
  if (/iPhone|iPad/.test(navigator.userAgent))
    return h("p", { class: "note" }, "Pour l'installer : bouton Partager, puis « Sur l'écran d'accueil ».");
  return null;
}

function accueil() {
  const enCours = etat.partie && !etat.partie.gagnants;
  return [
    h("header", {},
      h("h1", { tabindex: "-1", class: "enseigne", "aria-label": "Dolos" },
        h("span", { "aria-hidden": "true" }, "DOL", h("span", { class: "copie" }, "O"), "S")),
      h("p", { class: "accroche" }, "Un téléphone, un mot, un menteur.")),
    rangee(["citoyen", "citoyen", "citoyen", "imposteur", "citoyen"]),
    h("div", { class: "mur" },
      enCours && principal("Reprendre la partie", () => aller(etat.ecran.nom, etat.ecran)),
      bouton("Nouvelle partie", () => aller("preparation"), { class: enCours ? "second" : "principal" }),
      h("div", { class: "deux" },
        discret("Règles", () => aller("regles")),
        discret("Mes mots", () => aller("mesMots"))),
      installation()),
  ];
}

/* ---------- Préparation ---------- */

let messageJoueur = "";

const composition = () => {
  const n = Math.max(etat.joueurs.length, moteur.JOUEURS_MIN);
  const voulue = etat.auto ? moteur.compositionConseillee(n, etat.mode) : etat;
  return moteur.ajusterComposition(voulue, n, etat.mode);
};

function ajouterJoueur(nom) {
  nom = nom.trim().replace(/\s+/g, " ");
  if (!nom) return;
  if (etat.joueurs.some((j) => j.nom.toLowerCase() === nom.toLowerCase()))
    messageJoueur = `Il y a déjà ${nom} dans la partie.`;
  else {
    etat.joueurs.push({ nom, points: 0 });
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
      joueur.nom = nom;
      changementDeTable();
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
      changementDeTable();
      rafraichir();
    }, { class: "rond", "aria-label": `Monter ${joueur.nom} d'une place` }),
    bouton("×", () => {
      etat.joueurs.splice(i, 1);
      changementDeTable();
      rafraichir();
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
    bouton("−", () => changer(-1), { class: "rond", id: `${cle}-moins`, disabled: !permis(-1), "aria-label": `Moins : ${nom}` }),
    h("output", { "aria-label": nom }, String(c[cle])),
    bouton("+", () => changer(1), { class: "rond", id: `${cle}-plus`, disabled: !permis(1), "aria-label": `Plus : ${nom}` }));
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

/** Paires jouables avec les catégories cochées. */
const pairesChoisies = () => [
  ...CATEGORIES.filter((c) => etat.categories.includes(c.id))
    .flatMap((c) => c.paires.map((mots) => ({ mots, categorie: c.id }))),
  ...(etat.categories.includes(MES_MOTS) ? etat.mesMots.map((mots) => ({ mots, categorie: MES_MOTS })) : []),
];

function categories() {
  const ids = [...CATEGORIES.map((c) => c.id), ...(etat.mesMots.length ? [MES_MOTS] : [])];
  const toutes = ids.every((id) => etat.categories.includes(id));
  const n = ids.filter((id) => etat.categories.includes(id)).length;
  const resume = toutes ? "Toutes les catégories" : n === 0 ? "Aucune catégorie"
    : n === 1 ? nomCategorie(ids.find((id) => etat.categories.includes(id))) : `${n} catégories`;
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
        h("span", {}, nomCategorie(id))))),
    discret(toutes ? "Tout décocher" : "Tout cocher", () => {
      etat.categories = toutes ? [] : ids;
      rafraichir();
    }, { id: "toutes" }));
}

function roles() {
  const c = composition();
  const imposteurs = (n) => pluriel(n, "imposteur");
  const resume = etat.mode === "secret" ? imposteurs(c.blancs)
    : [c.imposteurs && imposteurs(c.imposteurs), c.blancs && `${c.blancs} M. Blanc`].filter(Boolean).join(", ");
  return repliable("roles", "Rôles", resume,
    etat.mode === "proches"
      ? [compteur("imposteurs", "Imposteurs", "Un mot voisin"), compteur("blancs", "M. Blanc", "Aucun mot, il improvise")]
      : compteur("blancs", "Imposteurs", "Aucun mot, ils improvisent"),
    c.blancs > 0 && h("label", { class: "bascule" },
      h("input", {
        type: "checkbox", id: "indice", checked: etat.indice[etat.mode],
        onchange: (e) => { etat.indice[etat.mode] = e.target.checked; rafraichir(); },
      }),
      h("span", {}, h("strong", {}, "Donner la catégorie à qui n'a pas de mot"),
        h("small", {}, etat.indice[etat.mode]
          ? "Il peut alors être le premier à parler."
          : "Sans elle, il ne parle jamais en premier."))),
    !etat.auto && discret("Revenir au conseil", () => { etat.auto = true; rafraichir(); }));
}

function distribuer() {
  const { paire, vues } = moteur.choisirPaire(pairesChoisies(), etat.vues);
  etat.vues = vues;
  etat.partie = moteur.creerPartie(etat.joueurs.map((j) => j.nom), paire,
    { mode: etat.mode, ...composition(), indice: etat.indice[etat.mode] });
  aller("distribution", { joueur: 0 });
}

function preparation() {
  const n = etat.joueurs.length;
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
      etat.joueurs.some((j) => j.points) && discret("Remettre les points à zéro", () => {
        etat.joueurs.forEach((j) => { j.points = 0; });
        rafraichir();
      })),
    h("section", {},
      h("h2", {}, "Version du jeu"),
      choix("mode", "Version du jeu", [
        ["proches", "Mots proches", "Les imposteurs reçoivent un mot voisin, et l'ignorent."],
        ["secret", "Mot secret", "Tout le monde a le même mot, sauf l'imposteur, qui n'a rien."],
      ], etat.mode, (v) => { etat.mode = v; etat.auto = true; }, "cartes")),
    h("section", { class: "reglages" },
      roles(),
      categories(),
      repliable("minuteur", "Minuteur", etat.minuteur ? `${etat.minuteur} min` : "Sans",
        choix("minuteur", "Minuteur de discussion", [[0, "Sans"], [1, "1 min"], [2, "2 min"], [3, "3 min"], [5, "5 min"]],
          etat.minuteur, (v) => { etat.minuteur = v; }, "segments"))),
    h("div", { class: "pied" },
      principal(manque > 0 ? `Encore ${pluriel(manque, "joueur")}`
        : pret ? "Distribuer les mots" : "Choisis au moins une catégorie", distribuer, { disabled: !pret })),
  ];
}

/* ---------- Distribution : maintenir pour voir ---------- */

/** Le mot n'est à l'écran que pendant l'appui. `fait` est appelé après la première lecture. */
function voirMot(i, fait) {
  const p = etat.partie;
  const { mot, indice } = moteur.carte(p, i);
  const zone = h("div", { class: "carte", "aria-live": "assertive" });
  const fenetre = h("div", { class: "fenetre" }, zone, h("div", { class: "volet g" }), h("div", { class: "volet d" }));
  let visible = false;

  const montrer = () => {
    if (visible) return;
    visible = true;
    fenetre.classList.add("ouverte");
    zone.replaceChildren(...(mot
      ? [h("small", {}, "Ton mot"), grandMot(mot, "mot")]
      : [h("small", {}, "Tu n'as pas de mot"), grandMot(nomRole("blanc", p.mode), "mot"),
        h("p", {}, indice ? `La catégorie : ${nomCategorie(indice).toLowerCase()}.` : "Écoute, improvise, et devine le mot des autres.")]));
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
  const { fenetre, pave } = voirMot(joueur, () => {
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

function minuteur(minutes) {
  let reste = minutes * 60_000, fin = null, horloge = null;
  const cadran = h("output", { role: "timer" });
  const commande = bouton("Lancer", basculer, { class: "second" });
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
      sonner();
    }, 200);
    montrer();
  }
  menage.push(arreter);
  montrer();
  return h("div", { class: "minuteur" }, cadran, commande);
}

function discussion() {
  const p = etat.partie;
  const ordre = moteur.ordreDeParole(p);
  return [
    barre(quitter(), h("span", {}, `Manche ${p.manche}`)),
    h("h1", { tabindex: "-1" }, grandMot(p.joueurs[ordre[0]].nom, "nom"), h("span", { class: "suite" }, "commence")),
    h("p", {}, "Chacun son tour, un indice sur son mot. Assez clair pour les siens, assez flou pour les autres."),
    h("ol", { class: "ordre" }, ordre.map((i) => h("li", {}, p.joueurs[i].nom))),
    etat.minuteur > 0 && minuteur(etat.minuteur),
    h("div", { class: "pied" },
      principal("Passer au vote", () => aller("vote")),
      discret("J'ai oublié mon mot", () => aller("oubli"))),
  ];
}

function oubli({ joueur }) {
  const p = etat.partie;
  const revenir = () => aller("discussion");
  if (joueur === undefined)
    return [
      barre(discret("Retour", revenir)),
      titre("Qui a oublié ?"),
      h("div", { class: "candidats" }, moteur.vivants(p).map((j) =>
        bouton(j.nom, () => aller("oubli", { joueur: j.i })))),
    ];
  const { fenetre, pave } = voirMot(joueur);
  return [
    barre(discret("Retour", revenir)),
    h("p", { class: "passe" }, "Le téléphone est pour"),
    h("h1", { tabindex: "-1" }, grandMot(p.joueurs[joueur].nom, "nom")),
    fenetre,
    h("div", { class: "pied" }, pave, principal("Reprendre la discussion", revenir)),
  ];
}

/* ---------- Vote et révélation ---------- */

function vote() {
  const p = etat.partie;
  let elu = null;
  const valider = bouton("Désigne quelqu'un", () => {
    etat.partie = moteur.eliminer(p, elu);
    compterLesPoints();
    vibrer(60);
    aller("revelation");
  }, { class: "principal", disabled: true });
  return [
    barre(discret("Retour", () => aller("discussion")), h("span", {}, `Manche ${p.manche}`)),
    titre("Qui est éliminé ?"),
    h("p", {}, "Comptez jusqu'à trois et pointez tous quelqu'un du doigt."),
    h("div", { class: "candidats", role: "radiogroup", "aria-label": "Joueur éliminé" },
      moteur.vivants(p).map((j) => h("label", {},
        h("input", {
          type: "radio", name: "elu", onchange: () => {
            elu = j.i;
            valider.disabled = false;
            valider.classList.add("danger");
            valider.textContent = `Éliminer ${j.nom}`;
          },
        }), h("span", {}, j.nom)))),
    h("div", { class: "pied" }, valider,
      discret("Égalité, personne ne sort", () => {
        etat.partie = moteur.mancheSuivante(p);
        aller("discussion");
      })),
  ];
}

function compterLesPoints() {
  if (!etat.partie.gagnants) return;
  moteur.pointsDeLaPartie(etat.partie).forEach((pts, i) => { etat.joueurs[i].points += pts; });
}

function trancher(trouve) {
  etat.partie = moteur.deviner(etat.partie, trouve);
  compterLesPoints();
  if (etat.partie.gagnants) aller("fin");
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

function revelation() {
  const p = etat.partie;
  const j = p.joueurs[p.dernierElimine];
  const restants = moteur.vivants(p).filter((v) => v.role !== "citoyen").length;
  const devine = moteur.doitDeviner(p);
  return [
    barre(quitter(), h("span", {}, `Manche ${p.manche}`)),
    h("p", { class: "passe" }, `${j.nom} était`),
    h("h1", { tabindex: "-1", class: "role" }, grandMot(nomRole(j.role, p.mode), "mot")),
    devine ? tentative(j.nom)
      : !p.gagnants && h("p", {}, `Encore ${pluriel(restants, "adversaire")} à démasquer.`),
    rangee([figure(j.role, p.mode)]),
    !devine && h("div", { class: "pied" }, p.gagnants
      ? principal("Voir le résultat", () => aller("fin"))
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
    .map((j, i) => ({ ...j, gain: gains[i], total: etat.joueurs[i].points }))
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
        h("th", { scope: "row" }, j.nom, h("small", { class: j.role }, nomRole(j.role, p.mode))),
        h("td", {}, j.gain ? `+${j.gain}` : ""),
        h("td", {}, String(j.total))))))),
    h("div", { class: "pied" },
      principal("Rejouer", distribuer, { disabled: pairesChoisies().length === 0 }),
      discret("Changer la table ou les réglages", () => aller("preparation"))),
  ];
}

/* ---------- Mes mots ---------- */

let messageMots = "";

function mesMots() {
  const a = h("input", { id: "mot-a", maxlength: "26", placeholder: "Mot", "aria-label": "Mot", autocomplete: "off" });
  const b = h("input", { id: "mot-b", maxlength: "26", placeholder: "Mot voisin", "aria-label": "Mot voisin", autocomplete: "off" });
  const ajouter = (e) => {
    e.preventDefault();
    const paire = [a.value, b.value].map((m) => m.trim().replace(/[\s|]+/g, " "));
    if (!paire[0] || !paire[1]) messageMots = "Il faut deux mots.";
    else if (moteur.normaliser(paire[0]) === moteur.normaliser(paire[1])) messageMots = "Les deux mots sont les mêmes.";
    else if (etat.mesMots.some((p) => moteur.clePaire(p) === moteur.clePaire(paire))) messageMots = "Cette paire est déjà là.";
    else {
      etat.mesMots.unshift(paire);
      if (!etat.categories.includes(MES_MOTS)) etat.categories.push(MES_MOTS);
      messageMots = "";
      rafraichir();
      document.getElementById("mot-a").focus();
      return;
    }
    bloc.textContent = messageMots;
  };
  const bloc = h("p", { class: "alerte", role: "status" }, messageMots);
  return [
    barre(discret("Retour", () => aller("accueil"))),
    titre("Mes mots"),
    h("p", {}, "Vos lieux, vos amis, vos blagues : ajoutez des paires qui se ressemblent sans se confondre. Elles forment une catégorie à part."),
    h("form", { class: "paire", onsubmit: ajouter }, a, b, h("button", { class: "principal" }, "Ajouter la paire")),
    bloc,
    h("ul", { class: "joueurs" }, etat.mesMots.map((p, i) => h("li", {},
      h("span", {}, p.join(" / ")),
      bouton("×", () => {
        etat.mesMots.splice(i, 1);
        if (!etat.mesMots.length) etat.categories = etat.categories.filter((c) => c !== MES_MOTS);
        rafraichir();
      }, { class: "rond", "aria-label": `Retirer ${p.join(" et ")}` })))),
  ];
}

/* ---------- Règles ---------- */

function regles() {
  const { citoyen, blanc, imposteur } = moteur.POINTS;
  const total = CATEGORIES.reduce((s, c) => s + c.paires.length, 0);
  const partieDe = (t, ...p) => h("section", {}, h("h2", {}, t), p.map((x) => h("p", {}, x)));
  return [
    barre(discret("Retour", () => aller("accueil"))),
    titre("Règles"),
    partieDe("Le principe",
      "Chacun regarde son mot en secret. Presque tout le monde a le même. À vous de trouver qui ne l'a pas, sans dire le vôtre."),
    partieDe("Mots proches",
      "Les imposteurs reçoivent un mot voisin : « pingouin » quand les autres ont « manchot ». Personne ne leur dit qu'ils sont imposteurs, ils le comprennent en écoutant.",
      "M. Blanc, lui, n'a aucun mot, et il le sait."),
    partieDe("Mot secret",
      "Tout le monde a le même mot, sauf l'imposteur, qui n'a rien. On peut lui donner la catégorie pour l'aider."),
    partieDe("Une manche",
      "Chacun son tour donne un indice : un mot, ou une courte phrase. Interdit de dire son mot, de le traduire ou de répéter un indice.",
      "On discute, puis on vote en pointant du doigt. Le plus désigné sort et son rôle est révélé. En cas d'égalité, personne ne sort et on refait un tour."),
    partieDe("Qui gagne",
      `Les citoyens gagnent quand tous leurs adversaires sont sortis : ${citoyen} points chacun, même éliminés.`,
      `Les imposteurs gagnent s'il ne reste qu'un citoyen. Ceux qui sont encore en jeu marquent ${imposteur} points, ou ${blanc} s'ils n'avaient pas de mot.`,
      `Un joueur sans mot qui se fait éliminer peut encore deviner celui des citoyens. S'il le trouve, il gagne seul et marque ${blanc} points.`),
    partieDe("Pourquoi Dolos",
      "Dans une fable de Phèdre, Prométhée modèle la statue de la Vérité. Son apprenti Dolos, la Ruse, en fait une copie parfaite, mais l'argile lui manque pour les pieds. Le mensonge ressemble à la vérité, et il ne tient pas debout."),
    h("p", { class: "note" }, `Version ${VERSION}, ${total} paires de mots. Rien ne quitte votre téléphone : ni compte, ni publicité, ni statistiques. Logiciel libre, `,
      h("a", { href: SOURCES, target: "_blank", rel: "noopener" }, "code source sur GitHub"), "."),
  ];
}

/* ---------- Départ ---------- */

// La police sert à mesurer les mots : on l'attend, sans jamais bloquer le jeu si elle manque
await document.fonts.load("800 100px Bricolage").catch(() => {});
poserFond();
dessiner({ nouveau: true });

if (!DANS_ANDROID && "serviceWorker" in navigator)
  navigator.serviceWorker.register("sw.js").catch(() => { /* le jeu marche aussi sans */ });
