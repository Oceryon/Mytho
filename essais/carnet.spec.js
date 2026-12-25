// Version 1.9.0 : carnet des parties, paires trop faciles, remplacement sur place, tables avec leurs réglages.
import { expect, test } from "@playwright/test";
import { lireLesMots, preparer } from "./outils.js";

test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => { throw e; });
  page.on("console", (m) => { if (m.type() === "error") throw new Error(m.text()); });
});
const noms = ["Alice", "Bruno", "Chloé", "David", "Emma"];
const bouton = (page, name) => page.getByRole("button", { name, exact: true });
const lire = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("dolos.1")));
const avec = async (page, etat) => {
  await page.goto("/");
  await page.evaluate((e) => localStorage.setItem("dolos.1", JSON.stringify(e)), etat);
  await page.reload();
};
const partie = (mots, plus) => ({ le: 1e12, mode: "proches", mots, gagnants: "citoyens", manches: 1, seul: null, menteurs: ["Alice"], ...plus });

test("une partie finie entre au carnet, et sa paire est signalée trop facile", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await preparer(page, noms);
  await bouton(page, "Distribuer les mots").click();
  await page.evaluate(() => {
    const e = JSON.parse(localStorage.getItem("dolos.1"));
    e.partie.joueurs.forEach((j, i) => { j.role = i ? "citoyen" : "imposteur"; });
    localStorage.setItem("dolos.1", JSON.stringify(e));
  });
  await page.reload();
  await bouton(page, "Reprendre la partie").click();
  await lireLesMots(page, noms);
  await bouton(page, "Passer au vote").click();
  await page.getByRole("radio", { name: "Alice", exact: true }).click();
  await bouton(page, "Éliminer Alice").click();
  await bouton(page, "Voir le résultat").click();
  const { carnet } = await lire(page);
  expect(carnet).toHaveLength(1);
  expect(carnet[0]).toMatchObject({ mode: "proches", gagnants: "citoyens", manches: 1, menteurs: ["Alice"] });
  const paire = carnet[0].mots.join(" / ");
  await page.goto("/");
  await bouton(page, "Palmarès").click();
  await page.getByRole("button", { name: /^Le carnet/ }).click();
  await expect(page.locator(".joueurs.carnet li")).toHaveCount(1);
  await expect(page.locator(".joueurs.carnet li")).toContainText(paire);
  await expect(page.locator(".joueurs.carnet li")).toContainText(/Les citoyens gagnent au premier vote\. Menteur\s: Alice\./);
  await bouton(page, "Retour").click();
  await expect(page.getByRole("heading", { name: "Palmarès" })).toBeVisible();
  await page.goto("/");
  await bouton(page, "Réglages").click();
  await page.getByRole("button", { name: /^Toutes les paires/ }).click();
  await page.getByRole("radio", { name: "Trop faciles" }).check({ force: true });
  await expect(page.locator("main li:visible")).toHaveCount(1);
  await expect(page.locator("main li:visible")).toContainText("Trouvée au premier vote");
});

test("on propose une meilleure paire à la place d'une faible, et elle part avec la liste", async ({ page }) => {
  await page.addInitScript(() => { navigator.share = async ({ text }) => { window.envoye = text; }; });
  await avec(page, { guide: true, nouveautes: "1.9.0", carnet: [partie(["Loup", "Renard"]), partie(["Renard", "Loup"], { gagnants: "imposteurs", manches: 2 }), partie(["Chien", "Chat"], { gagnants: "imposteurs" })] });
  await bouton(page, "Réglages").click();
  await page.getByRole("button", { name: /^Toutes les paires/ }).click();
  await page.getByRole("radio", { name: "Jouées", exact: true }).check({ force: true });
  await expect(page.locator("main li:visible")).toHaveCount(2);
  await page.getByRole("radio", { name: "Trop faciles" }).check({ force: true });
  await expect(page.locator("main li:visible")).toHaveCount(1);
  await expect(page.locator("main li:visible")).toContainText("Trouvée au premier vote, 1 fois sur 2");
  await bouton(page, "Écarter Loup / Renard").click();
  await page.getByRole("button", { name: /^Une meilleure idée/ }).click();
  await page.getByLabel("Mot voisin", { exact: true }).fill("loup");
  await bouton(page, "Remplacer").click();
  await expect(page.getByText("Il faut deux mots différents.")).toBeVisible();
  await page.getByLabel("Mot voisin", { exact: true }).fill("Coyote");
  await bouton(page, "Remplacer").click();
  await expect(page.getByText("Remplacée par Loup / Coyote")).toBeVisible();
  await bouton(page, "Envoyer la paire écartée").click();
  expect(await page.evaluate(() => window.envoye)).toBe("Paires à revoir dans Mytho :\nLoup / Renard, plutôt Loup / Coyote");
  let e = await lire(page);
  expect([e.mesMots, e.ecartees, e.remplacements]).toEqual([[["Loup", "Coyote"]], ["Loup|Renard"], { "Loup|Renard": ["Loup", "Coyote"] }]);
  // Tout revient en arrière d'un appui, même après une fermeture
  await page.reload();
  await bouton(page, "Réglages").click();
  await page.getByRole("button", { name: /^Mots écartés/ }).click();
  await expect(page.getByText("Remplacée par Loup / Coyote")).toBeVisible();
  await bouton(page, "Reprendre Loup / Renard").click();
  e = await lire(page);
  expect([e.mesMots, e.ecartees, e.remplacements]).toEqual([[], [], {}]);
});

test("une table retrouve ses joueurs et ses réglages, et « Annuler » rend les précédents", async ({ page }) => {
  await preparer(page, noms);
  await page.locator("#titre-roles").click();
  await page.locator("#regler-vengeur").check();
  await page.locator("#titre-tables").click();
  await page.getByLabel("Nom de la table à garder").fill("Amis");
  await bouton(page, "Garder").click();
  await page.locator("#regler-vengeur").uncheck();
  expect((await lire(page)).vengeur).toBe(false);
  await page.getByRole("button", { name: /^Asseoir Amis/ }).click();
  await expect(page.getByText("est à table, avec ses réglages")).toBeVisible();
  expect((await lire(page)).vengeur).toBe(true);
  await bouton(page, "Annuler").click();
  expect((await lire(page)).vengeur).toBe(false);
});

test("effacer le palmarès vide aussi le carnet ; corriger un prénom le corrige partout", async ({ page }) => {
  const j = { nom: "Alise", parties: 1, points: 0, gagnees: 0, mytho: 1, reussites: 0, demasque: 1 };
  await avec(page, { guide: true, nouveautes: "1.9.0", palmares: { citoyens: 1, joueurs: [j] }, carnet: [partie(["Loup", "Renard"], { menteurs: ["Alise"] })] });
  await bouton(page, "Palmarès").click();
  await bouton(page, "Alise").click();
  await page.locator("#prenom").fill("Alice");
  await bouton(page, "Corriger").click();
  expect((await lire(page)).carnet[0].menteurs).toEqual(["Alice"]);
  await bouton(page, "Retour").click();
  await page.locator("#effacer-palmares").click();
  await page.locator("#effacer-palmares").click();
  expect((await lire(page)).carnet).toEqual([]);
});
