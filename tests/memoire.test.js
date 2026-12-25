import test from "node:test";
import assert from "node:assert/strict";
import { relire } from "../app/memoire.js";
import { CATEGORIES } from "../app/mots.js";

const toutes = CATEGORIES.map((c) => c.id);
const anciennes = toutes.filter((c) => !["fetes", "monde", "ecrans"].includes(c));
const categories = (o) => relire(JSON.stringify(o)).categories.toSorted();

test("une nouvelle catégorie arrive cochée chez qui les avait toutes", () => {
  assert.deepEqual(categories({ categories: anciennes }), toutes.toSorted());
  assert.deepEqual(categories({ categories: [...anciennes, "perso"] }), [...toutes, "perso"].toSorted());
});

test("elle reste décochée chez qui avait choisi, et un choix enregistré est respecté", () => {
  assert.deepEqual(categories({ categories: ["table"] }), ["table"]);
  assert.deepEqual(categories({ categories: anciennes, connues: toutes }), anciennes.toSorted());
});

test("un enregistrement illisible rend une partie neuve", () => {
  assert.deepEqual(relire("{").categories, toutes);
  assert.deepEqual(relire(null).joueurs, []);
});
