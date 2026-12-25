import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { bloc, calculer } from "../outils/empreinte.js";
import { relire } from "../app/memoire.js";

const lire = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8").replaceAll("\r\n", "\n");

test("sw.js garde bien tous les fichiers dans leur dernière version (sinon : npm run empreinte)", () => {
  assert.ok(lire("app/sw.js").includes(bloc()));
});

test("la page n'appelle que des fichiers présents, et rien d'extérieur", () => {
  const page = lire("app/index.html");
  const liens = [...page.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
  const icones = JSON.parse(lire("app/manifest.webmanifest")).icons.map((i) => i.src);
  for (const l of [...liens, ...icones]) {
    assert.doesNotMatch(l, /^https?:/);
    assert.ok(existsSync(new URL("../app/" + l, import.meta.url)), l);
  }
  assert.ok(calculer().fichiers.includes("index.html"));
});

test("un seul numéro de version partout", () => {
  const { version } = JSON.parse(lire("package.json"));
  assert.match(lire("app/app.js"), new RegExp(`VERSION = "${version}"`));
  assert.match(lire("android/app/build.gradle"), new RegExp(`versionName "${version}"`));
});

test("une mémoire abîmée ne casse rien", () => {
  for (const brut of [null, "", "{", "3", "[]", '{"joueurs":7,"categories":{},"vues":[1],"mesMots":[["a"]],"partie":{}}']) {
    const e = relire(brut);
    assert.deepEqual([e.joueurs, e.vues, e.mesMots, e.partie], [[], [], [], null], String(brut));
    assert.ok(e.categories.length > 0);
  }
  const e = relire(JSON.stringify({ joueurs: [{ nom: "Ana", points: -4 }, { nom: " " }], mode: "secret", categories: ["table", "inconnue"] }));
  assert.deepEqual(e.joueurs, [{ nom: "Ana", points: 0 }]);
  assert.deepEqual([e.mode, e.categories], ["secret", ["table"]]);
});
