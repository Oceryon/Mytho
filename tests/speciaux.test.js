// Version 1.5.0 : rôles spéciaux, fiches réunies, sauvegarde.
import test from "node:test";
import assert from "node:assert/strict";
import {
  creerPartie, deviner, doitDeviner, doitVenger, eliminer, inscrire, juge, mancheSuivante, palmaresVide, pointsDeLaPartie, renommer, vivants,
} from "../app/moteur.js";
import { relire } from "../app/memoire.js";
import { coderSauvegarde, lireSauvegarde } from "../app/partage.js";

const PAIRE = { mots: ["Manchot", "Pingouin"], categorie: "animaux" };
const noms = (n) => Array.from({ length: n }, (_, i) => `J${i}`);
const jeu = (n, reglages) => creerPartie(noms(n), PAIRE, { mode: "proches", imposteurs: 1, blancs: 0, indice: false, ...reglages });
/** Une partie aux rôles choisis : « c » citoyen, « i » imposteur, « b » M. Blanc ; majuscule pour le Vengeur. */
const table = (code) => ({
  ...jeu(code.length, {}),
  joueurs: [...code].map((x, i) => ({
    nom: `J${i}`, elimine: false, role: { c: "citoyen", i: "imposteur", b: "blanc" }[x.toLowerCase()],
    ...(x !== x.toLowerCase() && { pouvoir: "vengeur" }),
  })),
});

test("les rôles spéciaux vont à deux joueurs différents, jamais Vengeur sans mot", () => {
  const juges = new Set();
  for (let k = 0; k < 400; k++) {
    const p = jeu(5, { imposteurs: 1, blancs: 1, pouvoirs: { juge: true, vengeur: true } });
    const v = p.joueurs.filter((j) => j.pouvoir === "vengeur"), g = p.joueurs.filter((j) => j.pouvoir === "juge");
    assert.deepEqual([v.length, g.length], [1, 1]);
    assert.notEqual(v[0].role, "blanc");
    juges.add(g[0].role);
  }
  assert.equal(juges.size, 3); // être Juge ne dit rien de son camp
  assert.ok(jeu(5, {}).joueurs.every((j) => !("pouvoir" in j)));
  assert.equal(jeu(3, { mode: "secret", blancs: 1, imposteurs: 0, pouvoirs: { vengeur: true } }).joueurs.filter((j) => j.pouvoir).length, 1);
});

test("le Vengeur peut renverser la partie, et le verdict l'attend", () => {
  let p = eliminer(table("Cci"), 0);
  assert.equal(p.gagnants, null);
  assert.ok(doitVenger(p));
  assert.equal(eliminer(p, 2).gagnants, "citoyens");
  assert.equal(eliminer(p, 1).gagnants, "imposteurs");
  assert.deepEqual(eliminer(p, 2).sorties, [{ manche: 1, i: 0, par: null }, { manche: 1, i: 2, par: 0 }]);
  // Dernier adversaire sorti : rien à venger
  p = eliminer(table("ccI"), 2);
  assert.equal(doitVenger(p), false);
  assert.equal(p.gagnants, "citoyens");
});

test("M. Blanc emporté par le Vengeur tente quand même sa chance", () => {
  const p = eliminer(eliminer(table("Cccib"), 0), 4);
  assert.ok(doitDeviner(p) && !doitVenger(p));
  const gagne = deviner(p, true);
  assert.equal(gagne.gagnants, "blanc");
  assert.deepEqual(pointsDeLaPartie(gagne), [0, 0, 0, 0, 6]);
  const suite = mancheSuivante(deviner(p, false));
  assert.equal(vivants(suite).length, 3);
  assert.equal(doitVenger(suite), false);
});

test("toutes les parties avec rôles spéciaux finissent, et le palmarès les accepte", () => {
  for (let k = 0; k < 600; k++) {
    const n = 3 + (k % 12);
    let p = jeu(n, { mode: k % 2 ? "secret" : "proches", imposteurs: 1 + (k % 3), blancs: k % 2, pouvoirs: { juge: true, vengeur: true } });
    for (let tour = 0; !p.gagnants; tour++) {
      assert.ok(tour < 60);
      if (doitDeviner(p)) p = deviner(p, false);
      else {
        if (p.dernierElimine !== null && !doitVenger(p)) p = mancheSuivante(p);
        const v = vivants(p);
        p = eliminer(p, v[Math.floor(Math.random() * v.length)].i);
      }
    }
    assert.equal(p.sorties.length, p.joueurs.filter((j) => j.elimine).length);
    assert.equal(inscrire(palmaresVide(), p).joueurs.length, n);
  }
});

test("le Juge disparaît avec son joueur", () => {
  const p = { ...table("cccci") };
  p.joueurs[1].pouvoir = "juge";
  assert.equal(juge(p).i, 1);
  assert.equal(juge(eliminer(p, 1)), undefined);
  assert.equal(juge(table("cci")), undefined);
});

test("corriger un prénom garde la fiche, réunir deux fiches additionne", () => {
  const ligne = (nom, k) => ({ nom, parties: k, points: 2 * k, gagnees: k, mytho: 1, reussites: 0, demasque: 1 });
  const p = { ...palmaresVide(), citoyens: 3, joueurs: [ligne("Léo", 3), ligne("Ana", 1), ligne("Leo", 2)] };
  assert.deepEqual(renommer(p, "Ana", "Anna").joueurs.map((j) => [j.nom, j.parties]), [["Léo", 3], ["Anna", 1], ["Leo", 2]]);
  const uni = renommer(p, "leo", "Léo");
  assert.deepEqual(uni.joueurs.map((j) => [j.nom, j.parties, j.points, j.mytho]), [["Ana", 1, 2, 1], ["Léo", 5, 10, 2]]);
  assert.equal(uni.citoyens, 3);
  assert.deepEqual(renommer(p, "Ana", "ANA").joueurs.length, 3);
});

test("une sauvegarde se relit dans un message, sauf la partie en cours et les mots joués", () => {
  const etat = relire(JSON.stringify({
    joueurs: [{ nom: "Zoé", points: 4 }], juge: true, parole: 30, vues: ["A|B"], ecartees: ["Chat|Chien"], mesMots: [["Œuf", "Île"]],
    palmares: { citoyens: 2, joueurs: [{ nom: "Zoé", parties: 2, points: 4 }] },
  }));
  const message = `Ma sauvegarde :\n${coderSauvegarde(etat)}\nà bientôt`;
  const lu = relire(lireSauvegarde(message));
  assert.deepEqual([lu.joueurs, lu.juge, lu.parole, lu.ecartees, lu.mesMots, lu.palmares.citoyens], [etat.joueurs, true, 30, ["Chat|Chien"], [["Œuf", "Île"]], 2]);
  assert.deepEqual([lu.vues, lu.partie], [[], null]);
  assert.equal(lireSauvegarde(message.slice(0, 200)), null);
  assert.equal(lireSauvegarde("bonjour"), null);
  assert.equal(relire('{"parole":12}').parole, 0);
});
