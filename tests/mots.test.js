import test from "node:test";
import assert from "node:assert/strict";
import { CATEGORIES } from "../app/mots.js";
import { clePaire, normaliser } from "../app/moteur.js";

test("chaque ligne porte deux mots différents, propres et affichables", () => {
  for (const { nom, paires } of CATEGORIES)
    for (const p of paires) {
      assert.equal(p.length, 2, `${nom} : ${p}`);
      assert.notEqual(normaliser(p[0]), normaliser(p[1]), `${nom} : ${p}`);
      for (const mot of p) {
        assert.equal(mot, mot.trim());
        assert.ok(mot.length >= 2 && mot.length <= 26, `${nom} : ${mot}`);
        assert.match(mot, /^\p{Lu}/u, `majuscule attendue : ${mot}`);
      }
    }
});

test("aucune paire en double, aucun mot répété dans une catégorie", () => {
  const cles = CATEGORIES.flatMap((c) => c.paires.map(clePaire));
  assert.equal(new Set(cles).size, cles.length);
  for (const { nom, paires } of CATEGORIES) {
    const mots = paires.flat().map(normaliser);
    assert.deepEqual(mots.filter((x, i) => mots.indexOf(x) !== i), [], nom);
  }
});

test("chaque catégorie a de quoi tenir plusieurs soirées", () => {
  for (const { nom, paires } of CATEGORIES) assert.ok(paires.length >= 40, `${nom} : ${paires.length}`);
});
