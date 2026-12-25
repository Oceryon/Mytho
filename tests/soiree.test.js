// Vote secret, palmarès et échange de mots.
import test from "node:test";
import assert from "node:assert/strict";
import {
  aLuiDeParler, connaitre, creerPartie, dejaDit, deviner, eliminer, depouiller, indicesDuJoueur, inscrire, mancheSuivante, noter, ordreDeParole, palmaresVide, tourSuivant,
} from "../app/moteur.js";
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
    assert.deepEqual(l, { nom: l.nom, parties: 1, points: m ? 0 : 2, gagnees: m ? 0 : 1, mytho: m ? 1 : 0, reussites: 0, demasque: m ? 1 : 0 });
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
  assert.deepEqual(e.palmares, { citoyens: 2, imposteurs: 0, blanc: 0, joueurs: [{ nom: "Ana", parties: 2, points: 0, gagnees: 0, mytho: 0, reussites: 0, demasque: 0 }] });
  for (const abime of [{ tables: 3, palmares: [] }, { tables: {}, palmares: { joueurs: 4 } }]) {
    const f = relire(JSON.stringify(abime));
    assert.deepEqual([f.tables, f.palmares.joueurs], [[], []]);
  }
});

test("le réglage de mise à jour se relit", () => {
  assert.deepEqual([relire("{}").majAuto, relire('{"majAuto":false}').majAuto], [true, false]);
});

test("le carnet, les remplacements et les réglages d'une table se relisent, même abîmés", () => {
  const bonne = { le: 5, mode: "proches", mots: ["Lapin", "Lièvre"], gagnants: "citoyens", manches: 1, seul: null, menteurs: ["Ana"] };
  const e = relire(JSON.stringify({
    carnet: [bonne, { ...bonne, mots: ["Lapin"] }, { ...bonne, gagnants: "blanc" }, { ...bonne, menteurs: 3 }, null],
    remplacements: { "Loup|Renard": ["Loup", "Coyote"], "A|B": ["C"], "D|E": 4 },
    tables: [{ nom: "Amis", joueurs: ["Ana"], reglages: { mode: "secret", imposteurs: 2, vengeur: true, joueurs: [{ nom: "Intrus" }], parole: "x" } }, { nom: "Vieille", joueurs: ["Bob"] }],
  }));
  assert.deepEqual(e.carnet, [bonne]);
  assert.deepEqual(e.remplacements, { "Loup|Renard": ["Loup", "Coyote"] });
  const { reglages } = e.tables[0];
  assert.deepEqual([reglages.mode, reglages.vengeur, "joueurs" in reglages, reglages.parole], ["secret", true, false, relire("{}").parole]);
  assert.equal("reglages" in e.tables[1], false);
  assert.equal(relire(JSON.stringify({ carnet: Array(150).fill(bonne) })).carnet.length, 100);
  for (const abime of [{ carnet: 3, remplacements: null }, { carnet: {}, remplacements: "x" }]) assert.deepEqual([relire(JSON.stringify(abime)).carnet, relire(JSON.stringify(abime)).remplacements], [[], {}]);
});

test("les indices se notent par tour, se corrigent, et l'on voit une répétition", () => {
  let p = partie(["Ana", "Bob", "Cid"]);
  const [a, b, c] = ordreDeParole(p);
  assert.equal(aLuiDeParler(p), a);
  p = noter(p, a, "  Pôle   Sud ");
  assert.equal(aLuiDeParler(p), b);
  p = noter(p, a, "Froid");
  assert.deepEqual(indicesDuJoueur(p, a), ["Froid"]);
  assert.equal(dejaDit(p, b, "le froid"), a);
  assert.equal(dejaDit(p, b, "banquise"), undefined);
  p = noter(noter(p, b, ""), c, "Oiseau");
  assert.equal(aLuiDeParler(p), undefined);
  assert.deepEqual(indicesDuJoueur(p, b), []);
  p = tourSuivant(p);
  assert.equal(p.tour, 2);
  assert.equal(aLuiDeParler(p), a);
  p = noter(p, a, "Marche");
  assert.deepEqual(indicesDuJoueur(p, a), ["Froid", "Marche"]);
  p = mancheSuivante(p);
  assert.deepEqual([p.manche, p.tour, indicesDuJoueur(p, a).length], [2, 1, 2]);
  // Une partie enregistrée par une version plus ancienne se continue
  const { indices, tour, ...vieille } = partie(["Ana", "Bob", "Cid"]);
  assert.deepEqual(indicesDuJoueur(noter(vieille, 0, "Glace"), 0), ["Glace"]);
});

test("un joueur est connu dès la distribution, et ses points s'ajoutent", () => {
  let palmares = connaitre(palmaresVide(), ["Ana", "Bob", "Cid"]);
  palmares = connaitre(palmares, ["ANA", "Dan"]);
  assert.deepEqual(palmares.joueurs.map((j) => [j.nom, j.parties]), [["Ana", 0], ["Bob", 0], ["Cid", 0], ["Dan", 0]]);
  let p = partie(["Ana", "Bob", "Cid"]);
  p = eliminer(p, place(p, "imposteur"));
  palmares = inscrire(inscrire(palmares, p), p);
  assert.deepEqual(palmares.joueurs.map((j) => j.parties), [2, 2, 2, 0]);
  assert.equal(palmares.joueurs.reduce((s, j) => s + j.points, 0), 8);
});

test("les points d'avant la 1.4.0 sont repris de la table", () => {
  const e = relire(JSON.stringify({ tours: 2, noter: false, joueurs: [{ nom: "Ana", points: 12 }], palmares: { joueurs: [{ nom: "ana", parties: 3 }, { nom: "Bob", parties: 1, points: 4 }] } }));
  assert.deepEqual([e.tours, e.noter, e.palmares.joueurs.map((j) => j.points)], [2, false, [12, 4]]);
  assert.equal(relire('{"tours":9}').tours, 1);
});
