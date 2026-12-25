// Vote secret, palmarès et échange de mots.
import test from "node:test";
import assert from "node:assert/strict";
import { creerPartie, deviner, eliminer, depouiller, inscrire, palmaresVide } from "../app/moteur.js";
import { coder, lirePaires, PAIRES_MAX } from "../app/partage.js";
import { relire } from "../app/memoire.js";

test("le dépouillement compte les voix et reconnaît une égalité", () => {
  assert.deepEqual(depouiller([2, 0, 2, 1, 2]), { compte: [[2, 3], [0, 1], [1, 1]], tete: [2] });
  assert.deepEqual(depouiller([3, 1, 3, 1]).tete, [1, 3]);
});

const partie = (noms, reglages) => creerPartie(noms, { mots: ["Manchot", "Pingouin"], categorie: "animaux" }, { mode: "proches", imposteurs: 1, blancs: 0, ...reglages });
const place = (p, role) => p.joueurs.findIndex((j) => j.role === role);

test("le palmarès retient qui gagne, qui ment et qui se fait prendre", () => {
  const noms = ["Ana", "Bob", "Cid"];
  let p = partie(noms);
  const menteur = noms[place(p, "imposteur")];
  p = eliminer(p, place(p, "imposteur"));
  let palmares = inscrire(palmaresVide(), p);
  assert.deepEqual([palmares.citoyens, palmares.imposteurs, palmares.blanc], [1, 0, 0]);
  for (const l of palmares.joueurs) {
    const m = l.nom === menteur;
    assert.deepEqual(l, { nom: l.nom, parties: 1, gagnees: m ? 0 : 1, mytho: m ? 1 : 0, reussites: 0, demasque: m ? 1 : 0 });
  }
  // Le même groupe rejoue, prénoms en majuscules : personne n'est compté deux fois
  let q = partie(noms.map((n) => n.toUpperCase()));
  q = eliminer(q, place(q, "citoyen"));
  const avant = structuredClone(palmares);
  const suite = inscrire(palmares, q);
  assert.deepEqual(palmares, avant, "l'ancien palmarès n'est pas modifié");
  assert.equal(suite.joueurs.length, 3);
  assert.equal(suite.imposteurs, 1);
  assert.equal(suite.joueurs.reduce((s, l) => s + l.reussites, 0), 1);
});

test("un M. Blanc démasqué qui trouve le mot gagne seul", () => {
  let p = partie(["Ana", "Bob", "Cid", "Dan"], { imposteurs: 0, blancs: 1 });
  p = deviner(eliminer(p, place(p, "blanc")), true);
  const palmares = inscrire(palmaresVide(), p);
  assert.equal(palmares.blanc, 1);
  assert.deepEqual(palmares.joueurs.filter((l) => l.gagnees).map((l) => [l.reussites, l.demasque]), [[1, 1]]);
});

test("les paires font l'aller-retour dans un lien, accents et barres compris", () => {
  const paires = [["Été", "Canicule"], ["AC/DC", "Kiss"], ["Œuf à la coque", "Œuf mollet"], ["🎸 Guitare", "Basse"]];
  const lien = "https://exemple.org/" + coder(paires);
  assert.match(lien, /#mots=[\w-]+$/);
  assert.deepEqual(lirePaires(`Tiens, mes mots : ${lien} à ce soir !`), paires);
});

test("un texte collé se lit ligne à ligne, le reste est écarté", () => {
  assert.deepEqual(lirePaires("Chat | Chien\r\nbonjour\n Pomme / Poire \nChien|Chat\nVélo|vélos\nA|B|C\n|Seul\n" + "x".repeat(27) + "|y"),
    [["Chat", "Chien"], ["Pomme", "Poire"]]);
  for (const t of ["", "#mots=", "#mots=%%%", "https://exemple.org/#mots=abc", "#mots=____"]) assert.deepEqual(lirePaires(t), [], t);
  assert.equal(lirePaires(Array.from({ length: 900 }, (_, i) => `mot${i}a|mot${i}b`).join("\n")).length, PAIRES_MAX);
});

test("tables et palmarès se relisent, même abîmés", () => {
  const e = relire(JSON.stringify({
    vote: "secret", guide: true, tables: [{ nom: "Famille", joueurs: ["Ana", 3, "Bob"] }, { nom: "" }, null],
    palmares: { citoyens: 2, imposteurs: -1, joueurs: [{ nom: "Ana", parties: 2, gagnees: "x" }, {}] },
  }));
  assert.deepEqual([e.vote, e.guide, e.tables], ["secret", true, [{ nom: "Famille", joueurs: ["Ana", "Bob"] }]]);
  assert.deepEqual(e.palmares, { citoyens: 2, imposteurs: 0, blanc: 0, joueurs: [{ nom: "Ana", parties: 2, gagnees: 0, mytho: 0, reussites: 0, demasque: 0 }] });
  for (const abime of [{ tables: 3, palmares: [] }, { tables: {}, palmares: { joueurs: 4 } }]) {
    const f = relire(JSON.stringify(abime));
    assert.deepEqual([f.tables, f.palmares.joueurs], [[], []]);
  }
});

test("le réglage de mise à jour se relit, et une date abîmée fait chercher à nouveau", () => {
  assert.deepEqual([relire("{}").majAuto, relire("{}").majVue], [true, { le: 0, version: null }]);
  const e = relire(JSON.stringify({ majAuto: false, majVue: { le: 12, version: "2.0.0" } }));
  assert.deepEqual([e.majAuto, e.majVue], [false, { le: 12, version: "2.0.0" }]);
  assert.deepEqual(relire(JSON.stringify({ majVue: { le: "hier", version: 3 } })).majVue, { le: 0, version: null });
});
