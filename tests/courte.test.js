import test from "node:test";
import assert from "node:assert/strict";
import { creerPartie, deviner, doitDeviner, doitVenger, eliminer, inscrire, mancheSuivante, palmaresVide, pointsDeLaPartie } from "../app/moteur.js";
import { relire } from "../app/memoire.js";

const NOMS = ["Alice", "Bruno", "Chloé", "David", "Emma"];
/** Une partie en un seul vote dont on choisit les rôles : c, i ou b, et le Vengeur. */
function partie(roles, vengeur) {
  const p = creerPartie(NOMS.slice(0, roles.length), { mots: ["Chat", "Chien"], categorie: "animaux" }, { mode: "proches", imposteurs: 1, blancs: 0, courte: true });
  p.joueurs.forEach((j, i) => {
    j.role = { c: "citoyen", i: "imposteur", b: "blanc" }[roles[i]];
    if (i === vengeur) j.pouvoir = "vengeur";
  });
  return p;
}

test("un seul vote : l'imposteur sorti, les citoyens gagnent, même s'il en reste un autre", () => {
  const p = eliminer(partie("iiccc"), 0);
  assert.equal(p.gagnants, "citoyens");
  assert.deepEqual(pointsDeLaPartie(p), [0, 0, 2, 2, 2]);
});

test("un seul vote : un citoyen sorti, tous les menteurs gagnent", () => {
  const p = eliminer(partie("ibccc"), 4);
  assert.equal(p.gagnants, "imposteurs");
  assert.deepEqual(pointsDeLaPartie(p), [10, 6, 0, 0, 0]);
});

test("un seul vote : M. Blanc garde sa dernière chance", () => {
  const p = eliminer(partie("bcccc"), 0);
  assert.ok(doitDeviner(p));
  assert.equal(p.gagnants, null);
  assert.equal(deviner(p, true).gagnants, "blanc");
  assert.equal(deviner(p, false).gagnants, "citoyens");
});

test("un seul vote : le Vengeur citoyen peut sauver son camp, le Vengeur démasqué n'emporte personne", () => {
  const p = eliminer(partie("icccc", 1), 1);
  assert.ok(doitVenger(p));
  assert.equal(eliminer(p, 0).gagnants, "citoyens");
  assert.equal(eliminer(p, 2).gagnants, "imposteurs");
  const q = eliminer(partie("iiccc", 0), 0);
  assert.ok(!doitVenger(q));
  assert.equal(q.gagnants, "citoyens");
});

test("un seul vote : une égalité fait seulement refaire un tour", () => {
  const p = mancheSuivante(partie("icccc"));
  assert.equal(p.gagnants, null);
  assert.equal(eliminer(p, 0).gagnants, "citoyens");
});

test("personne n'ouvre deux parties de suite", () => {
  const paire = { mots: ["Chat", "Chien"], categorie: "animaux" };
  let ouvreur = null;
  for (let k = 0; k < 300; k++) {
    const p = creerPartie(NOMS.slice(0, 3), paire, { mode: "secret", blancs: 1, indice: true, ouvreur });
    assert.notEqual(p.joueurs[p.premier].nom, ouvreur);
    ouvreur = p.joueurs[p.premier].nom;
  }
});

test("sans la catégorie, le dernier ouvreur peut rouvrir : l'écarter trahirait celui qui n'a pas de mot", () => {
  const paire = { mots: ["Chat", "Chien"], categorie: "animaux" };
  let revu = 0;
  for (let k = 0; k < 300; k++) {
    const p = creerPartie(NOMS.slice(0, 3), paire, { mode: "secret", blancs: 1, indice: false, ouvreur: "Alice" });
    assert.notEqual(p.joueurs[p.premier].role, "blanc");
    revu += p.joueurs[p.premier].nom === "Alice";
  }
  assert.ok(revu > 50, `Alice a ouvert ${revu} fois sur 300`);
});

test("la soirée se relit avec ses dates, et part des points de la table chez qui vient d'une version plus ancienne", () => {
  const fini = eliminer(partie("icccc"), 0);
  const soiree = { ...inscrire(palmaresVide(), fini), depuis: 1000, derniere: 2000 };
  assert.deepEqual(relire(JSON.stringify({ soiree })).soiree, soiree);
  const ancien = relire(JSON.stringify({ joueurs: [{ nom: "Ana", points: 6 }, { nom: "Bob", points: 0 }] })).soiree;
  assert.deepEqual(ancien.joueurs.map((j) => [j.nom, j.points, j.parties]), [["Ana", 6, 0]]);
  assert.deepEqual([ancien.citoyens, ancien.depuis], [0, 0]);
  for (const abime of [7, [], { joueurs: "x" }, { joueurs: [{ nom: 3 }], depuis: "hier" }])
    assert.deepEqual(relire(JSON.stringify({ soiree: abime })).soiree.joueurs, [], JSON.stringify(abime));
});
