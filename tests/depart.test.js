import test from "node:test";
import assert from "node:assert/strict";
import { carte, creerPartie, doitDeviner, doitVenger, eliminer, inscrire, mancheSuivante, palmaresVide, partir, pointsDeLaPartie, vivants } from "../app/moteur.js";
import { relire } from "../app/memoire.js";

const NOMS = ["Alice", "Bruno", "Chloé", "David", "Emma", "Farid"];
const ROLES = { c: "citoyen", i: "imposteur", b: "blanc" };
function partie(roles, plus = {}) {
  const p = creerPartie(NOMS.slice(0, roles.length), { mots: ["Chat", "Chien"], categorie: "animaux" }, { mode: "proches", imposteurs: 1, blancs: 0, ...plus });
  p.joueurs.forEach((j, i) => { j.role = ROLES[roles[i]]; });
  return p;
}

test("un départ laisse la partie continuer, sans dernière chance ni vengeance", () => {
  const p = partie("ibcccc");
  p.joueurs[2].pouvoir = "vengeur";
  const sansBlanc = partir(p, 1);
  assert.deepEqual([sansBlanc.arretee, sansBlanc.gagnants, doitDeviner(sansBlanc)], [false, null, false]);
  const sansVengeur = partir(p, 2);
  assert.deepEqual([sansVengeur.arretee, doitVenger(sansVengeur)], [false, false]);
  assert.equal(vivants(sansVengeur).length, 5);
  // Au tour suivant, la parole saute la place vide
  for (let k = 0, q = sansVengeur; k < 6; k++) { q = mancheSuivante(q); assert.notEqual(q.premier, 2); }
  assert.throws(() => partir(sansVengeur, 2));
});

test("un départ qui déciderait de la partie l'arrête sans vainqueur", () => {
  assert.ok(partir(partie("iccc"), 0).arretee); // plus de menteur
  assert.ok(partir(partie("icc"), 1).arretee); // plus qu'un citoyen
  assert.ok(!partir(partie("iccc"), 1).arretee);
  assert.equal(partir(partie("iccc"), 0).gagnants, null);
});

test("en un seul vote, le départ d'un menteur ne compte pas comme une victoire", () => {
  const p = partir(partie("iicccc", { courte: true }), 0);
  assert.ok(!p.arretee);
  assert.equal(eliminer(p, 2).gagnants, "imposteurs");
  assert.equal(eliminer(p, 1).gagnants, "citoyens");
});

test("celui qui part garde ses points de citoyen, un menteur parti ne marque rien et n'est pas démasqué", () => {
  const citoyens = eliminer(partir(partie("icccc"), 4), 0);
  assert.deepEqual(pointsDeLaPartie(citoyens), [0, 2, 2, 2, 2]);
  const parti = eliminer(partir(partie("iicccc"), 0), 1);
  assert.equal(parti.gagnants, "citoyens");
  const [alice, bruno] = inscrire(palmaresVide(), parti).joueurs;
  assert.deepEqual([alice.points, alice.demasque, bruno.demasque], [0, 0, 1]);
});

test("une partie dont quelqu'un est parti se reprend après fermeture", () => {
  const p = partir(partie("iccccc"), 5);
  const e = { joueurs: NOMS.slice(0, 5).map((nom) => ({ nom, points: 0 })), partie: p, ecran: { nom: "discussion" } };
  assert.equal(relire(JSON.stringify(e)).partie.joueurs.length, 6);
  e.joueurs.pop();
  assert.equal(relire(JSON.stringify(e)).partie, null);
});

test("seuls les imposteurs sont avertis, et seulement si on l'a choisi", () => {
  const p = partie("ibccc", { averti: true });
  assert.deepEqual(p.joueurs.map((_, i) => Boolean(carte(p, i).averti)), [true, false, false, false, false]);
  const q = partie("ibccc");
  assert.ok(q.joueurs.every((_, i) => !carte(q, i).averti));
});
