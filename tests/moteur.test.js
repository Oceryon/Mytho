import test from "node:test";
import assert from "node:assert/strict";
import * as m from "../app/moteur.js";
import { CATEGORIES } from "../app/mots.js";

const paire = { mots: ["Chien", "Loup"], categorie: "animaux" };
const noms = (n) => Array.from({ length: n }, (_, i) => `J${i + 1}`);
const C = "citoyen", I = "imposteur", B = "blanc";
const partie = (roles, plus = {}) => ({
  mode: "proches", indice: false, categorie: "animaux",
  motCitoyen: "Pingouin", motImposteur: "Manchot",
  joueurs: roles.map((role, i) => ({ nom: `J${i + 1}`, role, elimine: false })),
  manche: 1, premier: 0, dernierElimine: null, aDevine: false, gagnants: null, ...plus,
});

test("la répartition conseillée est toujours permise", () => {
  for (const mode of ["proches", "secret"])
    for (let n = m.JOUEURS_MIN; n <= m.JOUEURS_MAX; n++) {
      const c = m.compositionConseillee(n, mode);
      assert.deepEqual(m.ajusterComposition(c, n, mode), c, `${mode} à ${n}`);
      assert.ok(n - c.imposteurs - c.blancs > c.imposteurs + c.blancs);
    }
});

test("une répartition impossible est ramenée dans les limites", () => {
  assert.deepEqual(m.ajusterComposition({ imposteurs: 9, blancs: 9 }, 5, "proches"), { imposteurs: 2, blancs: 0 });
  assert.deepEqual(m.ajusterComposition({ imposteurs: 0, blancs: 0 }, 5, "proches"), { imposteurs: 1, blancs: 0 });
  assert.deepEqual(m.ajusterComposition({ imposteurs: 2, blancs: 0 }, 5, "secret"), { imposteurs: 0, blancs: 1 });
});

test("la distribution donne le bon nombre de rôles et les bons mots", () => {
  for (let essai = 0; essai < 300; essai++) {
    const p = m.creerPartie(noms(8), paire, { mode: "proches", imposteurs: 2, blancs: 1, indice: false });
    const nb = (r) => p.joueurs.filter((j) => j.role === r).length;
    assert.deepEqual([nb(C), nb(I), nb(B)], [5, 2, 1]);
    assert.notEqual(p.motCitoyen, p.motImposteur);
    assert.notEqual(p.joueurs[p.premier].role, B, "sans indice, M. Blanc n'ouvre jamais");
    p.joueurs.forEach((j, i) =>
      assert.equal(m.carte(p, i).mot, { [C]: p.motCitoyen, [I]: p.motImposteur, [B]: null }[j.role]));
  }
});

test("chaque place a la même chance d'être imposteur, et chaque mot d'être celui des citoyens", () => {
  const places = Array(5).fill(0);
  let chien = 0;
  const N = 10000;
  for (let k = 0; k < N; k++) {
    const p = m.creerPartie(noms(5), paire, { mode: "proches", imposteurs: 1, blancs: 0 });
    places[p.joueurs.findIndex((j) => j.role === I)]++;
    if (p.motCitoyen === "Chien") chien++;
  }
  // Marges larges (plus de sept écarts types) : l'essai ne doit jamais échouer par malchance.
  for (const x of places) assert.ok(Math.abs(x - N / 5) < 300, `places : ${places}`);
  assert.ok(Math.abs(chien - N / 2) < 360, `chien : ${chien}`);
});

test("avec l'indice, celui qui n'a pas de mot peut ouvrir et connaît la catégorie", () => {
  let ouvre = 0;
  for (let k = 0; k < 500; k++) {
    const p = m.creerPartie(noms(3), paire, { mode: "secret", imposteurs: 0, blancs: 1, indice: true });
    const i = p.joueurs.findIndex((j) => j.role === B);
    assert.deepEqual(m.carte(p, i), { mot: null, indice: "animaux" });
    if (p.premier === i) ouvre++;
  }
  assert.ok(ouvre > 0);
});

test("les citoyens gagnent quand tous les adversaires sont partis", () => {
  let p = m.eliminer(partie([C, C, C, I, I, C]), 3);
  assert.equal(p.gagnants, null);
  p = m.eliminer(m.mancheSuivante(p), 4);
  assert.equal(p.gagnants, "citoyens");
  assert.deepEqual(m.pointsDeLaPartie(p), [2, 2, 2, 0, 0, 2]);
});

test("les imposteurs gagnent quand il ne reste qu'un citoyen ; seuls les survivants marquent", () => {
  let p = m.eliminer(partie([C, C, C, I, I]), 3);
  p = m.eliminer(m.mancheSuivante(p), 0);
  assert.equal(p.gagnants, null);
  p = m.eliminer(m.mancheSuivante(p), 1);
  assert.equal(p.gagnants, "imposteurs");
  assert.deepEqual(m.pointsDeLaPartie(p), [0, 0, 0, 0, 10]);
});

test("M. Blanc éliminé devine d'abord, puis la partie continue ou s'arrête", () => {
  const p = m.eliminer(partie([C, C, C, I, B]), 4);
  assert.equal(p.gagnants, null);
  assert.ok(m.doitDeviner(p));
  const juste = m.deviner(p, true);
  assert.equal(juste.gagnants, "blanc");
  assert.deepEqual(m.pointsDeLaPartie(juste), [0, 0, 0, 0, 6]);
  const faux = m.deviner(p, false);
  assert.equal(faux.gagnants, null);
  assert.ok(!m.doitDeviner(faux));
  assert.equal(m.deviner(m.eliminer(partie([C, C, B]), 2), false).gagnants, "citoyens");
});

test("deux M. Blanc devinent chacun leur tour", () => {
  let p = m.deviner(m.eliminer(partie([C, C, C, B, B]), 3), false);
  assert.equal(p.gagnants, null);
  p = m.eliminer(m.mancheSuivante(p), 4);
  assert.ok(m.doitDeviner(p));
});

test("la parole tourne et saute les éliminés", () => {
  let p = partie([C, C, C, C, I], { premier: 4 });
  assert.deepEqual(m.ordreDeParole(p), [4, 0, 1, 2, 3]);
  p = m.mancheSuivante(m.eliminer(p, 0));
  assert.equal(p.premier, 1);
  assert.deepEqual(m.ordreDeParole(p), [1, 2, 3, 4]);
});

test("une partie menée au hasard finit toujours", () => {
  for (let k = 0; k < 500; k++) {
    const n = 3 + (k % 18);
    let p = m.creerPartie(noms(n), paire, { mode: "proches", ...m.compositionConseillee(n, "proches") });
    for (let garde = 0; !p.gagnants; garde++) {
      assert.ok(garde < 50);
      const v = m.vivants(p);
      p = m.eliminer(p, v[m.hasard(v.length)].i);
      if (m.doitDeviner(p)) p = m.deviner(p, false);
      if (!p.gagnants) p = m.mancheSuivante(p);
    }
  }
});

test("aucune paire ne revient avant que toutes aient servi", () => {
  const candidates = CATEGORIES[0].paires.map((mots) => ({ mots, categorie: "table" }));
  let vues = ["Autre|Paire"];
  const tirees = new Set();
  for (let k = 0; k < candidates.length; k++) {
    const r = m.choisirPaire(candidates, vues);
    vues = r.vues;
    tirees.add(m.clePaire(r.paire.mots));
  }
  assert.equal(tirees.size, candidates.length);
  assert.equal(m.choisirPaire(candidates, vues).vues.length, 2, "on repart de zéro sans oublier les autres");
});

test("la réponse de M. Blanc tolère accents, article, pluriel et faute de frappe", () => {
  const p = (motCitoyen, motImposteur = "Rien") => partie([C, C, B], { motCitoyen, motImposteur });
  for (const [mot, essai] of [
    ["Crème brûlée", "la creme brulee"], ["Œuf au plat", "oeuf au plat"], ["Pingouin", "PINGOUIN"],
    ["Pingouin", "les pingouins"], ["Pingouin", "pingoin"], ["Lasagnes", "lasagne"],
    ["La Joconde", "joconde"], ["Lave-linge", "lave linge"], ["Or", "l'or"]])
    assert.ok(m.motTrouve(p(mot), essai), `${essai} pour ${mot}`);
  for (const [mot, essai, autre] of [
    ["Pingouin", ""], ["Pingouin", "   "], ["Chat", "chant"], ["Pingouin", "manchot", "Manchot"],
    ["Poussin", "Coussin", "Coussin"], ["Or", "bronze"]])
    assert.ok(!m.motTrouve(p(mot, autre), essai), `${essai} refusé pour ${mot}`);
});
