// L'application Android sans téléphone : la même adresse réservée, et un faux pont vers le système.
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const ADRESSE = "https://appassets.androidplatform.net/";
const TYPES = { html: "text/html", js: "text/javascript", css: "text/css", woff2: "font/woff2", svg: "image/svg+xml", png: "image/png", webmanifest: "application/json" };

test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => { throw e; });
  await page.route(ADRESSE + "**", async (route) => {
    const f = new URL(route.request().url()).pathname.slice(1) || "index.html";
    await route.fulfill({ contentType: TYPES[f.split(".").at(-1)], body: await readFile(new URL("../app/" + f, import.meta.url)) });
  });
  await page.addInitScript(() => {
    window.appels = [];
    window.MythoAndroid = {
      fond() {},
      chercherMiseAJour() { window.appels.push("chercher"); },
      installerMiseAJour() { window.appels.push("installer"); },
      miseAJourSeule(oui) { window.appels.push(oui); },
    };
  });
});

const appels = (page) => page.evaluate(() => window.appels);
const repondre = (page, r) => page.evaluate((r) => window.mythoMaj(r), r);
const rouvrir = async (page) => { await page.goto(ADRESSE); await expect(page.getByRole("button", { name: "Nouvelle partie" })).toBeVisible(); };
const bandeau = (page) => page.locator(".mur .maj");

test("à l'ouverture, une nouvelle version s'annonce à l'accueil et s'installe d'un appui", async ({ page }) => {
  await rouvrir(page);
  expect(await appels(page)).toEqual(["chercher"]);
  await expect(bandeau(page)).toHaveCount(0);
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
  const avant = await page.getByRole("button", { name: "Nouvelle partie" }).boundingBox();
  await repondre(page, { etat: "disponible", version: "9.0.0" });
  await expect(bandeau(page)).toContainText("Version 9.0.0 disponible");
  // Le bandeau pousse les personnages, pas le bouton qu'un doigt allait toucher
  const apres = await page.getByRole("button", { name: "Nouvelle partie" }).boundingBox();
  expect(Math.abs(apres.y - avant.y)).toBeLessThan(1);
  // Tant qu'elle n'est pas installée, chaque ouverture la propose à nouveau
  await rouvrir(page);
  expect(await appels(page)).toEqual(["chercher"]);
  await repondre(page, { etat: "disponible", version: "9.0.0" });
  await page.getByRole("button", { name: "Installer", exact: true }).click();
  expect(await appels(page)).toEqual(["chercher", "installer"]);
  await expect(bandeau(page)).toContainText("Téléchargement en cours");
  await repondre(page, { etat: "echec", raison: "Le téléchargement n'a pas abouti. Rien n'a changé." });
  await expect(bandeau(page)).toContainText("n'a pas abouti");
  await expect(page.getByRole("button", { name: "Réessayer" })).toBeVisible();
});

/** Quitter le jeu sans le fermer, puis y revenir. */
const revenir = (page) => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));

test("à jour ou hors connexion, l'accueil ne dit rien, et chaque ouverture cherche à nouveau", async ({ page }) => {
  await rouvrir(page);
  await repondre(page, { etat: "ajour" });
  await expect(bandeau(page)).toHaveCount(0);
  await rouvrir(page); // une version a pu sortir entre-temps, même dans l'heure
  expect(await appels(page)).toEqual(["chercher"]);
  await repondre(page, { etat: "echec", raison: "Impossible de joindre GitHub." });
  await expect(page.locator("main")).not.toContainText("GitHub");
  await revenir(page); // l'échec ne compte pas : on réessaie
  expect(await appels(page)).toEqual(["chercher", "chercher"]);
});

test("resté ouvert, le jeu cherche encore quand on y revient, même après « Mytho est à jour »", async ({ page }) => {
  await page.clock.install();
  await rouvrir(page);
  await repondre(page, { etat: "ajour" });
  await revenir(page);
  expect(await appels(page)).toEqual(["chercher"]); // pas à chaque coup d'œil
  await page.getByRole("button", { name: "Réglages" }).click();
  await page.getByRole("button", { name: "Chercher une mise à jour" }).click();
  await repondre(page, { etat: "ajour" });
  await page.getByRole("button", { name: "Retour" }).click();
  await page.clock.fastForward(6 * 60_000);
  await revenir(page);
  expect(await appels(page)).toEqual(["chercher", "chercher", "chercher"]);
  await repondre(page, { etat: "disponible", version: "9.0.0" });
  await expect(bandeau(page)).toContainText("Version 9.0.0 disponible");
});

test("le bouton marche toujours, et la recherche à l'ouverture se coupe", async ({ page }) => {
  await rouvrir(page);
  await page.getByRole("button", { name: "Réglages" }).click();
  await page.getByRole("button", { name: "Chercher une mise à jour" }).click(); // la recherche d'ouverture n'a pas encore répondu
  await repondre(page, { etat: "ajour" });
  await expect(page.getByText("Mytho est à jour.")).toBeVisible();
  await page.getByRole("button", { name: "Chercher encore" }).click();
  await repondre(page, { etat: "echec", raison: "Impossible de joindre GitHub." });
  await expect(page.getByText("Impossible de joindre GitHub.")).toBeVisible();
  await repondre(page, { etat: "disponible", version: "9.0.0", seul: true });
  await expect(page.getByText("Elle s'installera quand tu quitteras le jeu.")).toBeVisible();
  await page.locator("#regler-majAuto").uncheck();
  expect((await appels(page)).at(-1)).toBe(false);
  await rouvrir(page);
  expect(await appels(page)).toEqual([]);
});
