// Ce qui rend une soirée plus simple : installation, partage, rattrapages, mises à jour.
import { expect, test } from "@playwright/test";
import { eliminer, lireLesMots, preparer } from "./outils.js";

const noms = ["Alice", "Bruno", "Chloé"];
const lancer = async (page) => {
  await page.getByRole("button", { name: "Distribuer les mots" }).click();
  return lireLesMots(page, noms);
};

test("un joueur retiré par erreur revient à sa place, et renommer garde la partie", async ({ page }) => {
  await preparer(page, noms);
  await lancer(page);
  await page.getByRole("button", { name: "Quitter" }).click();
  await page.getByRole("button", { name: "Nouvelle partie" }).click();
  await page.getByRole("button", { name: "Retirer Bruno" }).click();
  await expect(page.getByText("Bruno quitte la table.")).toBeVisible();
  await page.getByRole("button", { name: "Annuler" }).click();
  await expect(page.getByLabel("Joueur 2", { exact: true })).toHaveValue("Bruno");
  await page.getByLabel("Joueur 2", { exact: true }).fill("Bruna");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Retour" }).click();
  await page.getByRole("button", { name: "Reprendre la partie" }).click();
  await expect(page.locator(".ordre")).toContainText("Bruna");
});

test("le minuteur ne repart pas de zéro quand quelqu'un revoit son mot", async ({ page }) => {
  await page.clock.install();
  await preparer(page, noms);
  await page.getByText("Minuteur").click();
  await page.getByRole("radio", { name: "2 min" }).click();
  await lancer(page);
  await page.getByRole("button", { name: "Lancer" }).click();
  await page.clock.runFor(30_000);
  await expect(page.getByRole("timer")).toHaveText(/^1:(30|29)$/);
  await page.getByRole("button", { name: "Un souci avec un mot ?" }).click();
  await page.clock.runFor(20_000);
  await page.getByRole("button", { name: "Retour" }).click();
  await expect(page.getByRole("timer")).toHaveText(/^1:(30|29)$/);
  await expect(page.getByRole("button", { name: "Reprendre" })).toBeVisible();
});

test("un mot inconnu : on redistribue sans passer par les réglages", async ({ page }) => {
  await preparer(page, noms);
  const avant = (await lancer(page)).map((l) => l.mot);
  await page.getByRole("button", { name: "Un souci avec un mot ?" }).click();
  await page.getByRole("button", { name: "Distribuer d'autres mots" }).click();
  const apres = (await lireLesMots(page, noms)).map((l) => l.mot);
  expect(apres.some((m) => avant.includes(m))).toBe(false);
});

test("le rôle se fait attendre, et jamais avant l'heure", async ({ page }) => {
  await preparer(page, noms);
  await lancer(page);
  await eliminer(page, "Alice");
  await expect(page.getByText("Le groupe élimine")).toBeVisible();
  await expect(page.getByText("Alice était")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.dataset.ton)).toBe("clair");
  await expect(page.getByText("Alice était")).toBeVisible();
});

test("une nouvelle version s'applique à l'accueil, pas au milieu d'une partie", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await page.reload();
  await preparer(page, noms);
  await lancer(page);
  await page.evaluate(() => { window.ancienne = true; navigator.serviceWorker.dispatchEvent(new Event("controllerchange")); });
  await expect(page.getByRole("button", { name: "Passer au vote" })).toBeVisible();
  expect(await page.evaluate(() => window.ancienne)).toBe(true);
  await page.getByRole("button", { name: "Quitter" }).click();
  await expect(page.getByRole("button", { name: "Reprendre la partie" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.ancienne)).toBeUndefined();
});

for (const [cas, userAgent, attendu, absent] of [
  ["Chrome sur Android", "Mozilla/5.0 (Linux; Android 15; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36", "Télécharger Mytho.apk", "Ouvre d'abord"],
  ["navigateur intégré sur Android", "Mozilla/5.0 (Linux; Android 15; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36", "Ouvre d'abord Chrome", "Télécharger Mytho.apk"],
  ["Safari sur iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1", "Sur l'écran d'accueil", "Télécharger Mytho.apk"],
  ["navigateur intégré sur iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148", "Ouvre d'abord Safari", "Télécharger Mytho.apk"],
])
  test.describe(cas, () => {
    test.use({ userAgent });
    test("les bonnes consignes d'installation", async ({ page }) => {
      await page.goto("/");
      await page.getByRole("button", { name: "Installer", exact: true }).click();
      await expect(page.getByText(attendu)).toBeVisible();
      await expect(page.getByText(absent)).toHaveCount(0);
    });
  });

test("le code QR se partage depuis l'accueil", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Partager" }).click();
  await expect(page.getByRole("img", { name: /Code QR/ })).toBeVisible();
});

test("les réglages : nombre de mots, apparence gardée, tout effacer en deux fois", async ({ page }) => {
  await preparer(page, noms);
  await page.getByRole("button", { name: "Retour" }).click();
  await page.getByRole("button", { name: "Réglages" }).click();
  const { CATEGORIES } = await import("../app/mots.js");
  const paires = CATEGORIES.reduce((s, c) => s + c.paires.length, 0);
  const chiffres = (await page.locator(".chiffres dd").allTextContents()).map((t) => Number(t.replace(/\D/g, "")));
  expect(chiffres).toEqual([paires * 2, paires, 0]);
  await page.getByRole("radio", { name: "Sombre" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-nuit", "");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-nuit", "");
  await page.getByRole("button", { name: "Réglages" }).click();
  await page.locator("#effacer").click();
  await expect(page.getByText("Toucher encore pour effacer")).toBeVisible();
  await page.locator("#effacer").click();
  await expect(page.locator("html")).not.toHaveAttribute("data-nuit", "");
  await page.getByRole("button", { name: "Nouvelle partie" }).click();
  await expect(page.locator(".joueurs li")).toHaveCount(0);
});

test("chercher une mise à jour depuis le navigateur", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.getByRole("button", { name: "Réglages" }).click();
  await page.getByRole("button", { name: "Chercher une mise à jour" }).click();
  await expect(page.getByText("Mytho est à jour.")).toBeVisible();
  await context.setOffline(true);
  await page.getByRole("button", { name: "Chercher encore" }).click();
  await expect(page.getByText("Impossible de vérifier")).toBeVisible();
});

test("téléphone couché ou gros caractères : aucun mot n'est caché ni coupé", async ({ page }) => {
  const { CATEGORIES } = await import("../app/mots.js");
  const mots = [...CATEGORIES.flatMap((c) => c.paires.flat()), "La Belle au bois dormant", "Anticonstitutionnellement", ""];
  await preparer(page, noms);
  await page.getByRole("button", { name: "Distribuer les mots" }).click();
  for (const [width, height, taille] of [[390, 844, 100], [844, 390, 100], [667, 375, 100], [360, 740, 150], [320, 568, 100], [320, 568, 130]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate((t) => { document.documentElement.style.fontSize = `${t}%`; scrollTo(0, 0); }, taille);
    const b = await page.locator(".pave").boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    // Chaque mot du jeu prend la place de celui qui est affiché ; le vide, c'est l'écran de l'imposteur sans mot
    const caches = await page.locator(".carte").evaluate(async (carte, mots) => {
      const { largeur, tenir } = await import("/dessins.js");
      const contenu = (mot) => (mot
        ? `<small>Ton mot</small><span class="mot"></span>`
        : `<small>Tu n'as pas de mot</small><span class="mot"></span><p>La catégorie : vêtements et objets.</p>`);
      return mots.filter((mot) => {
        carte.innerHTML = contenu(mot);
        const el = carte.querySelector(".mot");
        el.textContent = mot || "Imposteur";
        el.style.setProperty("--largeur", largeur(el.textContent));
        return !tenir(carte);
      });
    }, mots);
    expect(caches, `${width} x ${height}, texte à ${taille} %`).toEqual([]);
    await page.mouse.up();
  }
});
