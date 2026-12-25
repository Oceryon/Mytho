// Vote secret, tables gardées, palmarès, échange de mots, partie d'essai et sons.
import { expect, test } from "@playwright/test";
import { eliminer, lireLesMots, preparer } from "./outils.js";
import { coder } from "../app/partage.js";

test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => { throw e; });
  page.on("console", (m) => { if (m.type() === "error") throw new Error(m.text()); });
});

const noms = ["Alice", "Bruno", "Chloé", "David"];
const bouton = (page, name) => page.getByRole("button", { name, exact: true });

async function voteSecret(page) {
  await preparer(page, noms);
  await page.locator("#titre-vote").click();
  await page.getByRole("radio", { name: /^Secret/ }).click();
  await bouton(page, "Distribuer les mots").click();
  return lireLesMots(page, noms);
}
async function voter(page, choix) {
  for (const [i, pour] of choix.entries()) {
    await expect(page.getByRole("heading", { name: noms[i] })).toBeVisible();
    await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
    await expect(page.getByRole("radio", { name: noms[i], exact: true })).toHaveCount(0);
    await page.getByRole("radio", { name: pour, exact: true }).click();
    await bouton(page, `Voter contre ${pour}`).click();
  }
}

test("vote secret : égalité, second tour entre ex aequo, puis élimination", async ({ page }) => {
  await voteSecret(page);
  await bouton(page, "Passer au vote").click();
  await voter(page, ["Bruno", "Alice", "Alice", "Bruno"]);
  await expect(page.getByRole("heading", { name: "Égalité" })).toBeVisible();
  await expect(page.getByText("Alice et Bruno ont 2 voix chacun.")).toBeVisible();
  await bouton(page, "Voter entre eux").click();
  await expect(page.getByRole("radio")).toHaveCount(1); // Alice ne peut désigner que Bruno
  await voter(page, ["Bruno", "Alice", "Bruno"]);
  await expect(page.getByRole("radio")).toHaveCount(2);
  // Le téléphone se ferme avant la dernière voix : rien n'est perdu
  await page.reload();
  await bouton(page, "Reprendre la partie").click();
  await expect(page.getByText("4 sur 4")).toBeVisible();
  await page.getByRole("radio", { name: "Bruno" }).click();
  await bouton(page, "Voter contre Bruno").click();
  await expect(page.getByText("Bruno est le plus désigné.")).toBeVisible();
  await expect(page.locator(".voix li").first()).toHaveText("Bruno3 voix");
  await bouton(page, "Éliminer Bruno").click();
  await expect(page.getByText("Bruno était")).toBeVisible();
});

test("vote secret : après deux égalités, personne ne sort", async ({ page }) => {
  await voteSecret(page);
  await bouton(page, "Passer au vote").click();
  await voter(page, ["Bruno", "Alice", "Alice", "Bruno"]);
  await bouton(page, "Voter entre eux").click();
  await voter(page, ["Bruno", "Alice", "Alice", "Bruno"]);
  await expect(bouton(page, "Voter entre eux")).toHaveCount(0);
  await bouton(page, "Personne ne sort").click();
  await expect(page.getByText("Manche 2")).toBeVisible();
});

test("une table gardée se rassoit d'un appui, et l'on peut annuler", async ({ page }) => {
  await preparer(page, noms);
  await page.locator("#titre-tables").click();
  await page.getByLabel("Nom de la table à garder").fill("Famille");
  await bouton(page, "Garder").click();
  await expect(page.getByRole("button", { name: /^Asseoir Famille/ })).toContainText("Alice, Bruno, Chloé, David");
  await page.reload();
  await bouton(page, "Nouvelle partie").click();
  for (const nom of ["Alice", "Bruno"]) await bouton(page, `Retirer ${nom}`).click();
  await page.locator("#titre-tables").click();
  await page.getByRole("button", { name: /^Asseoir Famille/ }).click();
  await expect(page.getByText("« Famille » est à table, avec ses réglages.")).toBeVisible();
  await expect(page.locator("ol.joueurs li")).toHaveCount(4);
  await bouton(page, "Annuler").click();
  await expect(page.locator("ol.joueurs li")).toHaveCount(2);
});

test("le palmarès se remplit à la fin d'une partie, une seule fois", async ({ page }) => {
  const trois = noms.slice(0, 3);
  await preparer(page, trois);
  await bouton(page, "Distribuer les mots").click();
  const lus = await lireLesMots(page, trois);
  const imposteur = lus.find((l) => lus.filter((m) => m.mot === l.mot).length === 1).nom;
  await eliminer(page, imposteur);
  await bouton(page, "Voir le résultat").click();
  await bouton(page, "Palmarès").click();
  await expect(page.locator(".chiffres")).toHaveText("partie1aux citoyens1aux menteurs0");
  await expect(page.locator(".titres")).toContainText(imposteur);
  await expect(page.getByRole("row", { name: new RegExp(imposteur) })).toContainText("0 gagnée, menteur une fois");
  await bouton(page, "Retour").click();
  await expect(page.getByRole("heading", { name: "Les citoyens gagnent" })).toBeVisible();
  await page.reload();
  await bouton(page, "Palmarès").click();
  await expect(page.locator(".chiffres")).toContainText("partie1");
  await page.locator("#effacer-palmares").click();
  await page.locator("#effacer-palmares").click();
  await expect(page.getByText("Il se remplira à la fin de la première partie.")).toBeVisible();
});

test("un lien apporte des mots sans les montrer, un texte collé aussi", async ({ page }) => {
  await page.goto("/" + coder([["Tonton Marcel", "Tonton René"], ["Été", "Canicule"]]));
  await expect(page.getByText(/^Ce lien contient 2 paires de mots/)).toBeVisible();
  await expect(page.locator("main")).not.toContainText("Marcel");
  expect(new URL(page.url()).hash).toBe("");
  await bouton(page, "Ajouter à mes mots").click();
  await expect(page.getByText("2 paires ajoutées.")).toBeVisible();
  await page.goto("/");
  await bouton(page, "Réglages").click();
  await page.getByRole("button", { name: "Mes mots" }).click();
  await expect(page.getByText("Tonton Marcel / Tonton René")).toBeVisible();
  await page.getByLabel("Mots à ajouter").fill("rien ici");
  await bouton(page, "Ajouter ces mots").click();
  await expect(page.getByText(/^Aucune paire trouvée/)).toBeVisible();
  await page.getByLabel("Mots à ajouter").fill("Chat | Chien\nCanicule | Été");
  await bouton(page, "Ajouter ces mots").click();
  await expect(page.getByText("1 paire ajoutée.")).toBeVisible();
  await expect(page.locator("ul.joueurs li")).toHaveCount(3);
  // Un lien abîmé le dit, et un lien ouvert alors que le jeu tourne déjà marche aussi
  await page.evaluate(() => { location.hash = "#mots=abc"; });
  await expect(page.getByText("Ce lien est abîmé ou incomplet.")).toBeVisible();
});

test("la partie d'essai apprend le jeu, puis ne se propose plus", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /^Première fois/ }).click();
  await page.getByRole("button", { name: "Maintiens pour voir" }).hover();
  await page.mouse.down();
  await expect(page.locator(".carte .mot")).toHaveText("Manchot");
  await page.mouse.up();
  await bouton(page, "C'est retenu").click();
  await page.getByRole("radio", { name: "Bruno" }).click();
  await bouton(page, "Accuser Bruno").click();
  await expect(page.getByRole("heading", { name: "C'était Chloé" })).toBeVisible();
  await page.goBack();
  await expect(bouton(page, "Nouvelle partie")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Première fois/ })).toHaveCount(0);
});

test("les sons suivent le réglage", async ({ page }) => {
  await page.addInitScript(() => {
    window.notes = 0;
    const creer = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () { window.notes++; return creer.call(this); };
  });
  await preparer(page, noms);
  await bouton(page, "Distribuer les mots").click();
  await lireLesMots(page, noms);
  await eliminer(page, "Alice");
  await expect(page.getByText("Alice était")).toBeVisible();
  expect(await page.evaluate(() => window.notes)).toBeGreaterThan(4);
  await page.goto("/");
  await bouton(page, "Réglages").click();
  await page.locator("#regler-son").uncheck();
  await bouton(page, "Retour").click();
  await page.evaluate(() => { window.notes = 0; });
  await bouton(page, "Nouvelle partie").click();
  await bouton(page, "Distribuer les mots").click();
  await lireLesMots(page, noms);
  await eliminer(page, "Bruno");
  await expect(page.getByText("Bruno était")).toBeVisible();
  expect(await page.evaluate(() => window.notes)).toBe(0);
});

test("rien ne déborde sur les nouveaux écrans d'un petit téléphone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const longs = ["Maximilien-Hugo", "Anne-Charlotte", "Wwwwwwwwwwwwwwww"];
  const verifier = async (ou) => expect(await page.evaluate(() => [...document.querySelectorAll("main *:not(.rangee *)")]
    .filter((e) => { const r = e.getBoundingClientRect(); return r.right > 320.5 || r.left < -0.5; })
    .map((e) => `${e.tagName}.${e.className} : ${e.textContent.slice(0, 40)}`)), ou).toEqual([]);
  await page.goto("/");
  await verifier("accueil");
  await page.evaluate((longs) => localStorage.setItem("dolos.1", JSON.stringify({
    joueurs: longs.map((nom) => ({ nom, points: 0 })), vote: "secret", tables: [{ nom: "Wwwwwwwwwwwwwwwwwwww", joueurs: longs }],
    mesMots: [["Wwwwwwwwwwwwwwwwwwwwwwwwww", "Mmmmmmmmmmmmmmmmmmmmmmmmmm"]],
    palmares: { citoyens: 120, imposteurs: 34, blanc: 5, joueurs: longs.map((nom) => ({ nom, parties: 159, points: 1234, gagnees: 120, mytho: 40, reussites: 12, demasque: 20 })) },
  })), longs);
  await page.reload();
  await bouton(page, "Palmarès").click();
  await verifier("palmarès");
  await page.evaluate(() => { document.documentElement.style.fontSize = "130%"; });
  await verifier("palmarès en gros caractères");
  expect(await page.evaluate(() => document.querySelector("table").getBoundingClientRect().right
    <= document.querySelector(".bilan").getBoundingClientRect().right)).toBe(true);
  await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
  await bouton(page, "Retour").click();
  await bouton(page, "Réglages").click();
  await page.getByRole("button", { name: "Mes mots" }).click();
  await verifier("mes mots");
  await page.goto("/");
  await bouton(page, "Nouvelle partie").click();
  await page.locator("#titre-tables").click();
  await verifier("tables");
  await bouton(page, "Distribuer les mots").click();
  await lireLesMots(page, longs);
  await bouton(page, "Passer au vote").click();
  await verifier("urne");
  for (const pour of [1, 0, 0]) {
    await page.getByRole("radio", { name: longs[pour] }).click();
    await page.locator(".pied .principal").click();
  }
  await verifier("dépouillement");
});
