// Les règles du jeu, sans rien d'affiché : tout ce qui suit se teste avec Node.
// Une partie est un simple objet, recopié à chaque coup, donc facile à enregistrer.

export const JOUEURS_MIN = 3;
export const JOUEURS_MAX = 20;

/** Points marqués par chaque gagnant. */
export const POINTS = { citoyen: 2, blanc: 6, imposteur: 10 };

/** Entier au hasard dans [0, n[, sans biais. */
export function hasard(n) {
  const t = new Uint32Array(1);
  const limite = Math.floor(2 ** 32 / n) * n;
  do crypto.getRandomValues(t); while (t[0] >= limite);
  return t[0] % n;
}

export function melanger(liste, tirer = hasard) {
  const r = [...liste];
  for (let i = r.length - 1; i > 0; i--) {
    const j = tirer(i + 1);
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

/** Il faut toujours plus de citoyens que d'adversaires. */
export const adversairesMax = (n) => Math.max(1, Math.floor((n - 1) / 2));

/** Répartition conseillée pour n joueurs. */
export function compositionConseillee(n, mode) {
  if (mode === "secret") return { imposteurs: 0, blancs: n < 7 ? 1 : n < 12 ? 2 : 3 };
  const blancs = n < 5 ? 0 : n < 12 ? 1 : 2;
  const imposteurs = n < 7 ? 1 : n < 9 ? 2 : n < 14 ? 3 : 4;
  return { imposteurs, blancs };
}

/** Ramène une répartition dans ce que le nombre de joueurs permet. */
export function ajusterComposition({ imposteurs, blancs }, n, mode) {
  const max = adversairesMax(n);
  if (mode === "secret") return { imposteurs: 0, blancs: Math.min(Math.max(1, blancs), max) };
  const i = Math.min(Math.max(0, imposteurs), max);
  const b = Math.min(Math.max(0, blancs), max - i);
  return i + b === 0 ? { imposteurs: 1, blancs: 0 } : { imposteurs: i, blancs: b };
}

/** Identifie une paire quel que soit l'ordre de ses mots. */
export const clePaire = ([a, b]) => [a, b].sort().join("|");

/**
 * Tire une paire parmi celles qui n'ont pas encore servi.
 * Quand tout a servi, on repart de zéro pour les paires proposées.
 */
export function choisirPaire(candidates, vues, tirer = hasard) {
  const deja = new Set(vues);
  let restantes = candidates.filter((c) => !deja.has(clePaire(c.mots)));
  let suite = vues;
  if (restantes.length === 0) {
    const reprises = new Set(candidates.map((c) => clePaire(c.mots)));
    suite = vues.filter((v) => !reprises.has(v));
    restantes = candidates;
  }
  const paire = restantes[tirer(restantes.length)];
  return { paire, vues: [...suite, clePaire(paire.mots)] };
}

/**
 * Distribue les rôles.
 * @param noms      noms des joueurs, dans l'ordre où ils sont assis
 * @param paire     { mots: [a, b], categorie }
 * @param reglages  { mode, imposteurs, blancs, indice, pouvoirs: { juge, vengeur }, courte, averti, ouvreur }
 *                  `courte` : un seul vote ; `averti` : les imposteurs savent qu'ils le sont ; `ouvreur` : le prénom de celui qui a ouvert la partie d'avant
 */
export function creerPartie(noms, paire, reglages, tirer = hasard) {
  const n = noms.length;
  if (n < JOUEURS_MIN || n > JOUEURS_MAX) throw new RangeError("Nombre de joueurs hors limites");
  const { imposteurs, blancs } = ajusterComposition(reglages, n, reglages.mode);
  const roles = melanger(
    Array.from({ length: n }, (_, i) =>
      i < imposteurs ? "imposteur" : i < imposteurs + blancs ? "blanc" : "citoyen"),
    tirer,
  );
  // Le sort décide aussi lequel des deux mots est celui des citoyens.
  const [motCitoyen, motImposteur] = tirer(2) ? paire.mots : [paire.mots[1], paire.mots[0]];
  const joueurs = noms.map((nom, i) => ({ nom, role: roles[i], elimine: false }));
  const { juge, vengeur } = reglages.pouvoirs ?? {};
  if (juge || vengeur) {
    const ordre = melanger(joueurs.map((_, i) => i), tirer);
    // Celui qui n'a pas de mot joue déjà sa dernière chance en sortant : il n'est jamais Vengeur.
    const v = vengeur ? ordre.find((i) => joueurs[i].role !== "blanc") : undefined;
    if (vengeur) joueurs[v].pouvoir = "vengeur";
    if (juge) joueurs[ordre.find((i) => i !== v)].pouvoir = "juge";
  }

  // Sans indice, celui qui n'a pas de mot ne peut pas ouvrir la discussion : il se trahirait.
  const premiers = joueurs
    .map((_, i) => i)
    .filter((i) => reglages.indice || joueurs[i].role !== "blanc");
  // Personne n'ouvre deux parties de suite. Seulement quand tout le monde peut ouvrir : écarter à la fois
  // le dernier ouvreur et celui qui n'a pas de mot désignerait presque ce dernier dans une petite table.
  const autres = premiers.length === n ? premiers.filter((i) => noms[i] !== reglages.ouvreur) : premiers;

  return {
    mode: reglages.mode,
    courte: Boolean(reglages.courte),
    averti: Boolean(reglages.averti),
    indice: Boolean(reglages.indice),
    categorie: paire.categorie,
    motCitoyen,
    motImposteur,
    joueurs,
    manche: 1,
    tour: 1, // tour de parole dans la manche
    indices: [], // ce que chacun a dit : { manche, tour, i, texte }
    sorties: [], // qui est sorti : { manche, i, par }, `par` étant le Vengeur qui l'emporte
    premier: autres[tirer(autres.length)],
    dernierElimine: null,
    aDevine: false,
    gagnants: null, // "citoyens", "imposteurs" ou "blanc"
  };
}

/** Ce que le joueur a le droit de lire sur son écran. */
export function carte(partie, i) {
  const { role } = partie.joueurs[i];
  if (role === "blanc")
    return { mot: null, indice: partie.indice ? partie.categorie : null };
  return role === "imposteur"
    ? { mot: partie.motImposteur, indice: null, averti: Boolean(partie.averti) }
    : { mot: partie.motCitoyen, indice: null };
}

export const vivants = (partie) =>
  partie.joueurs.map((j, i) => ({ ...j, i })).filter((j) => !j.elimine);

/** Ordre de parole de la manche : on fait le tour de la table à partir du premier. */
export function ordreDeParole(partie) {
  const n = partie.joueurs.length;
  return Array.from({ length: n }, (_, k) => (partie.premier + k) % n)
    .filter((i) => !partie.joueurs[i].elimine);
}

/** Encore un tour de parole avant de voter. */
export const tourSuivant = (partie) => ({ ...partie, tour: (partie.tour ?? 1) + 1 });

const indicesDe = (partie) => partie.indices ?? []; // une partie commencée avant la version 1.4.0 n'en a pas
const deCeTour = (partie, i) => (d) => d.i === i && d.manche === partie.manche && d.tour === (partie.tour ?? 1);

/** Retient l'indice d'un joueur pour ce tour ; un second le remplace, un texte vide veut dire « on passe ». */
export const noter = (partie, i, texte) => ({
  ...partie,
  indices: [...indicesDe(partie).filter((d) => !deCeTour(partie, i)(d)),
    { manche: partie.manche, tour: partie.tour ?? 1, i, texte: texte.trim().replace(/\s+/g, " ").slice(0, 40) }],
});

export const indicesDuJoueur = (partie, i) => indicesDe(partie).filter((d) => d.i === i && d.texte).map((d) => d.texte);

/** Le premier de la manche qui n'a pas encore été noté à ce tour, ou undefined quand tout le monde a parlé. */
export const aLuiDeParler = (partie) => ordreDeParole(partie).find((i) => !indicesDe(partie).some(deCeTour(partie, i)));

/** Qui a déjà donné cet indice ? Le règlement interdit de répéter. */
export const dejaDit = (partie, i, texte) =>
  indicesDe(partie).find((d) => d.texte && !deCeTour(partie, i)(d) && normaliser(d.texte) === normaliser(texte))?.i;

function verdict(partie) {
  // Un seul vote : il suffit qu'un menteur soit sorti
  if (partie.courte) return menteurSorti(partie) ? "citoyens" : "imposteurs";
  return camp(partie);
}

/** Le camp qui a gagné d'après ceux qui restent, ou null. */
function camp(partie) {
  const restants = vivants(partie);
  const citoyens = restants.filter((j) => j.role === "citoyen").length;
  if (citoyens === restants.length) return "citoyens";
  if (citoyens <= 1) return "imposteurs";
  return null;
}

const menteurSorti = (partie) => partie.joueurs.some((j) => j.elimine && !j.parti && j.role !== "citoyen");

/** M. Blanc tente sa chance avant que la partie ne reprenne ou ne s'achève. */
export const doitDeviner = (partie) =>
  partie.gagnants === null && partie.dernierElimine !== null &&
  partie.joueurs[partie.dernierElimine].role === "blanc" && !partie.aDevine;

/** Le Vengeur emporte quelqu'un en sortant, sauf si les citoyens ont déjà gagné. Le verdict attend son choix. */
export const doitVenger = (partie) =>
  partie.gagnants === null && partie.dernierElimine !== null &&
  partie.joueurs[partie.dernierElimine].pouvoir === "vengeur" &&
  vivants(partie).some((j) => j.role !== "citoyen") && !(partie.courte && menteurSorti(partie));

/** Le Juge encore en jeu, celui qui tranche les égalités. */
export const juge = (partie) => vivants(partie).find((j) => j.pouvoir === "juge");

/** Élimine un joueur. Si c'est M. Blanc ou le Vengeur, le verdict attend sa réponse. */
export function eliminer(partie, i) {
  if (partie.gagnants || partie.joueurs[i].elimine) throw new Error("Élimination impossible");
  const suite = {
    ...partie,
    joueurs: partie.joueurs.map((j, k) => (k === i ? { ...j, elimine: true } : j)),
    dernierElimine: i,
    aDevine: false,
    sorties: [...(partie.sorties ?? []), { manche: partie.manche, i, par: doitVenger(partie) ? partie.dernierElimine : null }],
  };
  if (suite.joueurs[i].role !== "blanc" && !doitVenger(suite)) suite.gagnants = verdict(suite);
  return suite;
}

/**
 * Quelqu'un doit s'en aller. Ni vote, ni dernière chance, ni vengeance : la partie continue sans lui,
 * ou s'arrête sans vainqueur (`arretee`) si ce départ suffisait à la décider.
 */
export function partir(partie, i) {
  if (partie.gagnants || partie.joueurs[i].elimine) throw new Error("Départ impossible");
  const suite = {
    ...partie,
    joueurs: partie.joueurs.map((j, k) => (k === i ? { ...j, elimine: true, parti: true } : j)),
    sorties: [...(partie.sorties ?? []), { manche: partie.manche, i, par: null, parti: true }],
  };
  return { ...suite, arretee: camp(suite) !== null };
}

/** Compte les voix du vote secret : { compte: [[joueur, voix]…] du plus au moins désigné, tete: [les premiers] }. */
export function depouiller(voix) {
  const urne = new Map();
  for (const i of voix) urne.set(i, (urne.get(i) ?? 0) + 1);
  const compte = [...urne].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  return { compte, tete: compte.filter(([, n]) => n === compte[0][1]).map(([i]) => i) };
}

/** Résultat de la tentative de M. Blanc. */
export function deviner(partie, trouve) {
  if (!doitDeviner(partie)) throw new Error("Personne n'a à deviner");
  const suite = { ...partie, aDevine: true };
  suite.gagnants = trouve ? "blanc" : verdict(suite);
  return suite;
}

/** Manche suivante : la parole passe au voisin encore en jeu. */
export function mancheSuivante(partie) {
  if (partie.gagnants) throw new Error("La partie est finie");
  const n = partie.joueurs.length;
  let premier = partie.premier;
  do premier = (premier + 1) % n; while (partie.joueurs[premier].elimine);
  return { ...partie, manche: partie.manche + 1, tour: 1, premier, dernierElimine: null };
}

/** Points de la partie, dans l'ordre des joueurs. */
export function pointsDeLaPartie(partie) {
  return partie.joueurs.map((j, i) => {
    if (partie.gagnants === "citoyens") return j.role === "citoyen" ? POINTS.citoyen : 0;
    if (partie.gagnants === "blanc") return i === partie.dernierElimine ? POINTS.blanc : 0;
    if (partie.gagnants === "imposteurs") return j.role !== "citoyen" && !j.elimine ? POINTS[j.role] : 0;
    return 0;
  });
}

export const palmaresVide = () => ({ citoyens: 0, imposteurs: 0, blanc: 0, joueurs: [] });

const ligneVide = (nom) => ({ nom, parties: 0, points: 0, gagnees: 0, mytho: 0, reussites: 0, demasque: 0 });
export const memeNom = (a, b) => a.toLowerCase() === b.toLowerCase();

/** Fait entrer des joueurs dans le palmarès dès leur première distribution, pour les retrouver la fois suivante. */
export const connaitre = (palmares, noms) => ({
  ...palmares,
  joueurs: [...palmares.joueurs, ...noms.filter((n) => !palmares.joueurs.some((j) => memeNom(j.nom, n))).map(ligneVide)],
});

/** Corrige un prénom. S'il a déjà une fiche, les deux n'en font plus qu'une. */
export function renommer(palmares, ancien, nouveau) {
  const fiche = palmares.joueurs.find((j) => memeNom(j.nom, ancien));
  const autre = palmares.joueurs.find((j) => j !== fiche && memeNom(j.nom, nouveau));
  const somme = Object.fromEntries(Object.entries(fiche).map(([c, v]) => [c, c === "nom" ? nouveau : v + (autre?.[c] ?? 0)]));
  return { ...palmares, joueurs: palmares.joueurs.filter((j) => j !== autre).map((j) => (j === fiche ? somme : j)) };
}

/** Ajoute une partie finie au palmarès. Un joueur se reconnaît à son prénom, majuscules ignorées. */
export function inscrire(palmares, partie) {
  const gains = pointsDeLaPartie(partie);
  const joueurs = connaitre(palmares, partie.joueurs.map((j) => j.nom)).joueurs.map((j) => ({ ...j }));
  partie.joueurs.forEach((j, i) => {
    const ligne = joueurs.find((l) => memeNom(l.nom, j.nom));
    const menteur = j.role !== "citoyen", gagne = gains[i] > 0;
    ligne.nom = j.nom;
    ligne.parties += 1;
    ligne.points += gains[i];
    ligne.gagnees += gagne;
    ligne.mytho += menteur;
    ligne.reussites += menteur && gagne;
    ligne.demasque += menteur && j.elimine && !j.parti;
  });
  return { ...palmares, joueurs, [partie.gagnants]: palmares[partie.gagnants] + 1 };
}

/** Met un mot à plat : sans accents, majuscules, article, pluriel ni ponctuation. */
export function normaliser(mot) {
  return mot
    .toLowerCase()
    .replace(/œ/g, "oe").replace(/æ/g, "ae")
    .normalize("NFD").replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ").trim()
    .replace(/^(le|la|les|l|un|une|des|du|de|d) (?=.)/, "")
    .split(" ").map((m) => (m.length > 3 ? m.replace(/[sx]$/, "") : m)).join("");
}

function distance(a, b) {
  let ligne = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const suivante = [i];
    for (let j = 1; j <= b.length; j++)
      suivante[j] = Math.min(ligne[j] + 1, suivante[j - 1] + 1, ligne[j - 1] + (a[i - 1] !== b[j - 1]));
    ligne = suivante;
  }
  return ligne[b.length];
}

/** La proposition vaut-elle le mot des citoyens ? Une faute de frappe passe sur un mot long. */
export function motTrouve(partie, proposition) {
  const essai = normaliser(proposition);
  const juste = normaliser(partie.motCitoyen);
  if (essai && essai === juste) return true;
  if (!essai || essai === normaliser(partie.motImposteur)) return false;
  return juste.length >= 6 && distance(essai, juste) <= 1;
}
